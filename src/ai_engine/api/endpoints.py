from collections import Counter
import hmac
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import List, Optional
import torch

from core.config import settings
from core.tokenizer import DynamicHybridTokenizer
from models.writer import WriterModel
from models.detector import DetectorModel
from rl.environment import AlternatingCurriculumManager, prob_to_non_neutral_pct

router = APIRouter()

# 1. تهيئة القاموس الهجين الديناميكي المبني من الصفر (حروف + إضافة الكلمات تلقائياً فور كتابتها)
print("Initializing DynamicHybridTokenizer (From-Scratch Self-Growing Vocab)...")
tokenizer = DynamicHybridTokenizer(max_vocab_size=8192)

# 2. تهيئة النموذج الكاتب (فهيم مع Weight Tying) والنموذج المُخمّن (الكاشف) من الصفر
print("Initializing WriterModel (Weight-Tied) and DetectorModel from scratch...")
writer_model = WriterModel(vocab_size=tokenizer.vocab_size)
guesser_model = DetectorModel(vocab_size=tokenizer.vocab_size)

# 3. معجم تكرار كلمات البشر التراكمي عبر جميع المحادثات
human_token_counts: Counter = Counter()

# 4. مدير التدريب المتناوب (GRPO + Token Attribution + Checkpoints + Disk Persistence)
curriculum = AlternatingCurriculumManager(
    writer_model, guesser_model, tokenizer, human_token_counts, auto_load=True
)


def observe_and_record_human_text(text: str) -> List[str]:
    """
    1. إضافة أي كلمة سعودية/عربية جديدة كتبها الإنسان فوراً إلى القاموس الديناميكي
       وتهيئة أوزانها بمتوسط أوزان حروفها في النموذجين (فهيم والمُخمّن).
    2. تحديث عدّاد تكرار كلمات البشر الحقيقية فقط (لا تُستدعى أبداً على ردود فهيم).
    """
    added_words: List[str] = []
    if not text or not text.strip():
        return added_words

    newly_promoted = tokenizer.observe_human_text(text)
    for new_id, char_ids in newly_promoted:
        writer_model.init_new_word_embedding(new_id, char_ids)
        guesser_model.init_new_word_embedding(new_id, char_ids)
        added_words.append(tokenizer.id_to_token[new_id])

    word_ids = tokenizer.encode_words_only(text)
    for tid in word_ids:
        human_token_counts[int(tid)] += 1

    if newly_promoted or word_ids:
        curriculum.save_to_disk(save_weights=bool(newly_promoted))

    return added_words


def get_top_human_words(limit: int = 8) -> List[dict]:
    results = []
    for tid, cnt in human_token_counts.most_common(limit):
        if 0 <= tid < tokenizer.active_vocab_size:
            word = tokenizer.id_to_token[tid].strip()
            if word:
                results.append({"word": word, "count": int(cnt)})
    return results


def build_training_status() -> dict:
    status = curriculum.get_status()
    status["top_human_words"] = get_top_human_words(8)
    status["unique_human_tokens"] = len(human_token_counts)
    status["total_human_token_uses"] = sum(human_token_counts.values())
    return status


class MessageItem(BaseModel):
    sender: str
    content: str
    actual_sender: Optional[str] = None


class ChatRequest(BaseModel):
    message: str
    user_id: str
    history: Optional[List[MessageItem]] = None
    use_context_copy: bool = True
    is_opening: bool = False


class GuessRequest(BaseModel):
    history: List[MessageItem]
    actual_sender: Optional[str] = None  # 'human' أو 'generator' (لا يُمرر للشبكة العصبية أبداً)
    turn_count: Optional[int] = None


class DistillRequest(BaseModel):
    rounds: int = 5


class ResetRequest(BaseModel):
    password: str = ""


@router.post("/chat/interact")
async def interact_with_writer(request: ChatRequest):
    """
    توليد رد فهيم بناءً على **كامل سجل المحادثة (`history`)** والقاموس الديناميكي النشط
    ومعجم تكرار كلمات البشر.
    """
    if request.history and len(request.history) > 0:
        context_text = "\n".join(
            [f"{m.sender}: {m.content}" for m in request.history[-10:]]
        )
    else:
        context_text = request.message

    input_ids = torch.tensor(
        [tokenizer.encode(context_text, add_special_tokens=True, max_length=192)],
        dtype=torch.long,
    )

    top_items = human_token_counts.most_common(150)
    lex_ids = [tid for tid, _ in top_items if tid < tokenizer.active_vocab_size]
    lex_counts = [
        cnt for tid, cnt in top_items if tid < tokenizer.active_vocab_size
    ]

    with torch.inference_mode():
        output_ids, copied_count = writer_model.generate(
            input_ids,
            max_new_tokens=8,
            lexicon_token_ids=lex_ids,
            lexicon_counts=lex_counts,
            use_human_lexicon=request.use_context_copy and bool(lex_ids),
            active_vocab_size=tokenizer.active_vocab_size,
        )

    new_tokens = output_ids[0, input_ids.shape[1] :].tolist()
    generated_text = tokenizer.decode(new_tokens, skip_special_tokens=True)

    return {
        "status": "success",
        "reply": generated_text if generated_text.strip() else "؟",
        "copied_tokens_count": copied_count,
        "active_vocab_size": tokenizer.active_vocab_size,
        "learned_words_count": tokenizer.learned_words_count,
        "top_human_words": get_top_human_words(8),
    }


@router.post("/chat/guess")
async def guess_sender(request: GuessRequest):
    """
    1. إذا كانت الرسالة الأخيرة من الإنسان: تُضاف كلماتها الجديدة فوراً للقاموس الديناميكي وتُحسب في معجم التكرار.
    2. تقييم المحادثة بشكل أعمى (USER1 / USER2 فقط) بنسبة مئوية بدون حياد (≠ 50%).
    3. قرار المُخمّن بإنهاء المحادثة (بما في ذلك من الدور الأول إن انكشف الروبوت بثقة عالية).
    """
    if not request.history:
        return {"status": "error", "message": "History is empty"}

    newly_learned_words: List[str] = []
    if request.actual_sender == "human" and request.history[-1].content.strip():
        newly_learned_words = observe_and_record_human_text(
            request.history[-1].content
        )

    turn_count = request.turn_count or len(request.history)
    turn_ratio = min(1.0, turn_count / float(settings.MAX_TURNS))

    text_context = "\n".join(
        [f"{msg.sender}: {msg.content}" for msg in request.history]
    )
    input_ids = torch.tensor(
        [tokenizer.encode(text_context, add_special_tokens=True, max_length=256)],
        dtype=torch.long,
    )

    guesser_model.eval()
    with torch.inference_mode():
        human_prob_t, stop_prob_t = guesser_model.evaluate(
            input_ids, turn_ratio=turn_ratio
        )
        human_prob = float(human_prob_t.item())
        stop_prob = float(stop_prob_t.item())

    human_pct = prob_to_non_neutral_pct(human_prob)
    leaning = "human" if human_pct > 50 else "robot"
    confidence_distance = abs(human_pct - 50)

    termination_reason = None
    should_terminate = False

    if turn_count >= settings.MAX_TURNS:
        should_terminate = True
        termination_reason = "max_turns"
    elif turn_count >= 2 and (
        stop_prob >= settings.DETECTOR_STOP_THRESHOLD or confidence_distance >= 30
    ):
        should_terminate = True
        termination_reason = "detector_decision"
    elif turn_count == 1 and confidence_distance >= 38:
        should_terminate = True
        termination_reason = "detector_decision"

    round_result = None
    if should_terminate and request.actual_sender in ("human", "generator"):
        structured_history = [
            {
                "masked_sender": m.sender,
                "content": m.content,
                "actual_sender": m.actual_sender or request.actual_sender,
            }
            for m in request.history
        ]
        round_result = curriculum.finalize_round(
            history=structured_history,
            final_human_pct=human_pct,
            actual_sender=request.actual_sender,
            turn_count=turn_count,
        )

    return {
        "status": "success",
        "human_pct": human_pct,
        "robot_pct": 100 - human_pct,
        "leaning": leaning,
        "stop_prob": round(stop_prob, 3),
        "should_terminate": should_terminate,
        "termination_reason": termination_reason,
        "turn_count": turn_count,
        "max_turns": settings.MAX_TURNS,
        "newly_learned_words": newly_learned_words,
        "round_result": round_result,
        "training_status": build_training_status(),
    }


@router.get("/training/status")
async def get_training_status():
    return {
        "status": "success",
        "training": build_training_status(),
    }


@router.post("/training/reset")
async def reset_training(request: ResetRequest):
    """
    إعادة تهيئة القاموس الديناميكي والنموذجين وتصفير التدريب والـ ELO على القرص والذاكرة.
    يتطلب كلمة المرور الصحيحة.
    """
    if not hmac.compare_digest(request.password or "", settings.RESET_PASSWORD):
        raise HTTPException(status_code=403, detail="Invalid reset password.")

    global tokenizer, writer_model, guesser_model, curriculum
    AlternatingCurriculumManager.clear_disk_storage()
    human_token_counts.clear()
    tokenizer = DynamicHybridTokenizer(max_vocab_size=8192)
    writer_model = WriterModel(vocab_size=tokenizer.vocab_size)
    guesser_model = DetectorModel(vocab_size=tokenizer.vocab_size)
    curriculum = AlternatingCurriculumManager(
        writer_model, guesser_model, tokenizer, human_token_counts, auto_load=False
    )

    return {
        "status": "success",
        "message": "تمت إعادة تهيئة القاموس الديناميكي والنماذج وتصفير التدريب من الصفر.",
        "training": build_training_status(),
    }


@router.post("/training/distill-simulate")
async def simulate_surrogate_distillation(request: DistillRequest):
    report = curriculum.run_surrogate_distillation(num_rounds=request.rounds)
    return {
        "status": "success",
        "distillation": report,
        "training": build_training_status(),
    }


@router.get("/model/info")
async def get_model_info():
    # حساب المعاملات الفريدة فقط (بعد مشاركة الأوزان Weight Tying)
    unique_params = sum(
        p.numel() for p in set(writer_model.parameters())
    )
    model_size_mb = unique_params * 4 / (1024**2)

    return {
        "status": "success",
        "info": {
            "version": f"Gen {len(curriculum.writer_checkpoints) + 1}",
            "elo": curriculum.writer_elo,
            "is_training": curriculum.training_phase == "writer",
            "parameters_count": f"{unique_params:,}",
            "size_mb": f"{model_size_mb:.2f} MB",
            "architecture": "Weight-Tied GRPO Transformer (Dynamic Vocab)",
            "tokenizer": "DynamicHybridTokenizer (From-Scratch)",
            "vocab_size": tokenizer.active_vocab_size,
            "max_vocab_size": tokenizer.max_vocab_size,
            "embed_dim": writer_model.embedding.embedding_dim,
        },
    }


@router.get("/model/guesser/info")
async def get_guesser_model_info():
    unique_params = sum(
        p.numel() for p in set(guesser_model.parameters())
    )
    model_size_mb = unique_params * 4 / (1024**2)

    return {
        "status": "success",
        "info": {
            "version": f"Gen {len(curriculum.detector_checkpoints) + 1}",
            "elo": curriculum.detector_elo,
            "is_training": curriculum.training_phase == "detector",
            "parameters_count": f"{unique_params:,}",
            "size_mb": f"{model_size_mb:.2f} MB",
            "architecture": "Dual-Head Classifier + Stop Transformer",
            "tokenizer": "DynamicHybridTokenizer (From-Scratch)",
            "vocab_size": tokenizer.active_vocab_size,
            "max_vocab_size": tokenizer.max_vocab_size,
            "embed_dim": guesser_model.embedding.embedding_dim,
        },
    }
