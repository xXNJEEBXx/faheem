from collections import Counter, deque
from copy import deepcopy
from datetime import datetime
from enum import Enum
import json
import os
from pathlib import Path
import shutil
from typing import Dict, List, Optional
from pydantic import BaseModel
import torch
import torch.nn as nn
import torch.optim as optim

from core.config import settings
from core.tokenizer import DynamicHybridTokenizer
from models.writer import WriterModel
from models.detector import DetectorModel

BASE_DIR = Path(__file__).resolve().parent.parent
STORAGE_DIR = Path(os.environ.get("AI_STORAGE_DIR", str(BASE_DIR / "storage")))
SEED_STORAGE_DIR = BASE_DIR / "seed_storage"


class ActionType(Enum):
    TOKEN = "token"  # اختيار حرف أو مسافة أو كلمة
    STOP = "stop"  # إنهاء الدور


class Action(BaseModel):
    action_type: ActionType
    value: float | int


def prob_to_non_neutral_pct(prob: float) -> int:
    """
    تحويل احتمالية (0.0 - 1.0) إلى نسبة مئوية صارمة بدون منطقة حياد (ممنوع 50%):
    - 51% إلى 99%: يميل إلى (إنسان)
    - 1% إلى 49%: يميل إلى (روبوت)
    """
    raw_pct = int(round(float(prob) * 100))
    raw_pct = max(1, min(99, raw_pct))
    if raw_pct == 50:
        return 51 if float(prob) >= 0.5 else 49
    return raw_pct


class RewardSystem:
    def __init__(
        self,
        base_penalty: float = settings.BASE_STEP_PENALTY,
        wait_penalty: float = settings.WAIT_PENALTY,
    ):
        self.base_penalty = base_penalty
        self.wait_penalty = wait_penalty

    def calculate_step_penalty(self, num_tokens: int) -> float:
        return -self.base_penalty * max(1, num_tokens)

    def calculate_wait_penalty(self, turn_count: int) -> float:
        return -self.wait_penalty * max(0, turn_count - 1)

    def turn_loss_weight(self, turn_index: int, total_turns: int) -> float:
        if total_turns <= 1:
            return 1.0
        progress = turn_index / float(total_turns - 1)
        return 0.25 + 0.75 * progress


class AlternatingCurriculumManager:
    """
    مدير التدريب التنافسي المتناوب:
    - يعمل مع DynamicHybridTokenizer (القاموس الديناميكي ذاتي النمو).
    - الطور 1 (detector): تجميد فهيم وتدريب المُخمّن بأوزان تصاعدية حتى 60% في آخر 10 جولات -> حفظ Checkpoint.
    - الطور 2 (writer): تجميد المُخمّن وتدريب فهيم بـ:
        1) GRPO (توليد 4 ردود مرشحة ومقارنتها نسبياً ضد المُخمّن + مجمع نقاط الحفظ)
        2) التقييم التدريجي كلمة بكلمة (Token-Level Prefix Attribution) لمعرفة أي كلمة فضحته أو نفعته!
    - حفظ واسترجاع تلقائي للأوزان والقاموس والـ ELO على القرص.
    """

    def __init__(
        self,
        writer_model: WriterModel,
        detector_model: DetectorModel,
        tokenizer: DynamicHybridTokenizer,
        human_token_counts: Counter,
        auto_load: bool = True,
    ):
        self.writer_model = writer_model
        self.detector_model = detector_model
        self.tokenizer = tokenizer
        self.human_token_counts = human_token_counts
        self.reward_system = RewardSystem()

        self.writer_optimizer = optim.Adam(self.writer_model.parameters(), lr=2e-4)
        self.detector_optimizer = optim.Adam(self.detector_model.parameters(), lr=2e-4)
        self.bce_loss = nn.BCELoss()

        self.training_phase: str = "detector"  # 'detector' أو 'writer'
        self.generation: int = 1
        self.window_size: int = settings.SLIDING_WINDOW_SIZE
        self.recent_round_outcomes: deque = deque(maxlen=self.window_size)

        self.writer_elo: int = 1000
        self.detector_elo: int = 1000
        self.elo_k: int = 32
        self.total_completed_rounds: int = 0
        self.training_steps_detector: int = 0
        self.training_steps_writer: int = 0

        self.round_history: List[Dict] = []
        self.detector_checkpoints: List[Dict] = []
        self.writer_checkpoints: List[Dict] = []
        self._detector_state_pool: List[Dict] = []
        self._cached_checkpoint_detector: Optional[DetectorModel] = None

        self.last_distillation_report: Optional[Dict] = None
        self.last_grpo_summary: Optional[Dict] = None

        STORAGE_DIR.mkdir(parents=True, exist_ok=True)
        if auto_load:
            self._seed_storage_if_empty()
            self.load_from_disk()

    @staticmethod
    def _seed_storage_if_empty():
        if (STORAGE_DIR / "state.json").exists():
            return
        if not SEED_STORAGE_DIR.exists() or not (SEED_STORAGE_DIR / "state.json").exists():
            return
        STORAGE_DIR.mkdir(parents=True, exist_ok=True)
        for seed_file in SEED_STORAGE_DIR.iterdir():
            if seed_file.is_file():
                target = STORAGE_DIR / seed_file.name
                if not target.exists():
                    shutil.copy2(seed_file, target)
        print("[Persistence] Seeded initial model weights from seed_storage.")

    @property
    def sliding_window_accuracy(self) -> float:
        if not self.recent_round_outcomes:
            return 0.0
        scores = [
            (100.0 if val else 0.0) if isinstance(val, bool) else float(val)
            for val in self.recent_round_outcomes
        ]
        return round(sum(scores) / len(scores), 1)

    def _encode_tensor(self, text: str, max_length: int = 256) -> torch.Tensor:
        ids = self.tokenizer.encode(text, add_special_tokens=True, max_length=max_length)
        return torch.tensor([ids], dtype=torch.long)

    def save_to_disk(self, save_weights: bool = True):
        try:
            STORAGE_DIR.mkdir(parents=True, exist_ok=True)
            self.tokenizer.save(STORAGE_DIR / "vocab.json")
            if save_weights:
                torch.save(self.writer_model.state_dict(), STORAGE_DIR / "writer_latest.pt")
                torch.save(self.detector_model.state_dict(), STORAGE_DIR / "detector_latest.pt")

            state_payload = {
                "engine_version": "dynamic-grpo-v2",
                "training_phase": self.training_phase,
                "generation": self.generation,
                "recent_round_outcomes": list(self.recent_round_outcomes),
                "writer_elo": self.writer_elo,
                "detector_elo": self.detector_elo,
                "total_completed_rounds": self.total_completed_rounds,
                "training_steps_detector": self.training_steps_detector,
                "training_steps_writer": self.training_steps_writer,
                "round_history": self.round_history[-100:],
                "detector_checkpoints": self.detector_checkpoints,
                "writer_checkpoints": self.writer_checkpoints,
                "last_distillation_report": self.last_distillation_report,
                "last_grpo_summary": self.last_grpo_summary,
                "human_token_counts": {
                    str(k): int(v) for k, v in self.human_token_counts.items()
                },
            }
            (STORAGE_DIR / "state.json").write_text(
                json.dumps(state_payload, ensure_ascii=False, indent=2),
                encoding="utf-8",
            )
        except Exception as exc:
            print(f"[Persistence] Warning: failed to save state: {exc}")

    def load_from_disk(self):
        state_path = STORAGE_DIR / "state.json"
        vocab_path = STORAGE_DIR / "vocab.json"
        writer_path = STORAGE_DIR / "writer_latest.pt"
        detector_path = STORAGE_DIR / "detector_latest.pt"

        if not state_path.exists():
            return

        try:
            state_payload = json.loads(state_path.read_text(encoding="utf-8"))
            # التأكد من توافق النسخة مع القاموس الديناميكي الجديد
            if state_payload.get("engine_version") != "dynamic-grpo-v2":
                print("[Persistence] Detected legacy AraBERT state — clearing for fresh dynamic engine.")
                self.clear_disk_storage()
                return

            self.tokenizer.load(vocab_path)

            self.training_phase = state_payload.get("training_phase", "detector")
            self.generation = int(state_payload.get("generation", 1))
            self.recent_round_outcomes = deque(
                state_payload.get("recent_round_outcomes", []),
                maxlen=self.window_size,
            )
            self.writer_elo = int(state_payload.get("writer_elo", 1000))
            self.detector_elo = int(state_payload.get("detector_elo", 1000))
            self.total_completed_rounds = int(
                state_payload.get("total_completed_rounds", 0)
            )
            self.training_steps_detector = int(
                state_payload.get("training_steps_detector", 0)
            )
            self.training_steps_writer = int(
                state_payload.get("training_steps_writer", 0)
            )
            self.round_history = state_payload.get("round_history", [])
            self.detector_checkpoints = state_payload.get("detector_checkpoints", [])
            self.writer_checkpoints = state_payload.get("writer_checkpoints", [])
            self.last_distillation_report = state_payload.get(
                "last_distillation_report", None
            )
            self.last_grpo_summary = state_payload.get("last_grpo_summary", None)

            self.human_token_counts.clear()
            for k, v in state_payload.get("human_token_counts", {}).items():
                self.human_token_counts[int(k)] = int(v)

            if writer_path.exists():
                self.writer_model.load_state_dict(
                    torch.load(writer_path, map_location="cpu", weights_only=True)
                )
            if detector_path.exists():
                self.detector_model.load_state_dict(
                    torch.load(detector_path, map_location="cpu", weights_only=True)
                )

            cp_files = sorted(STORAGE_DIR.glob("detector_cp_*.pt"))[-3:]
            self._detector_state_pool = [
                torch.load(p, map_location="cpu", weights_only=True) for p in cp_files
            ]
            if self._detector_state_pool:
                self._cached_checkpoint_detector = DetectorModel(
                    vocab_size=self.tokenizer.vocab_size
                )
                self._cached_checkpoint_detector.load_state_dict(
                    self._detector_state_pool[-1]
                )
                self._cached_checkpoint_detector.eval()

            # تهيئة أوزان أي إيموجيات أو رموز جديدة في القاموس وحفظ الحالة
            for tid in range(self.tokenizer.active_vocab_size):
                tok_str = self.tokenizer.id_to_token[tid]
                if self.tokenizer.is_emoji(tok_str):
                    if self.writer_model.embedding.weight[tid].abs().sum().item() == 0:
                        self.writer_model.init_new_word_embedding(tid, [])
                    if self.detector_model.embedding.weight[tid].abs().sum().item() == 0:
                        self.detector_model.init_new_word_embedding(tid, [])
            self.save_to_disk()

            print(
                f"[Persistence] Loaded dynamic engine state: Gen {self.generation}, "
                f"Active Vocab={self.tokenizer.active_vocab_size}, Rounds={self.total_completed_rounds}"
            )
        except Exception as exc:
            print(f"[Persistence] Warning: could not load saved state: {exc}")

    @staticmethod
    def clear_disk_storage():
        if not STORAGE_DIR.exists():
            return
        for f in STORAGE_DIR.glob("*"):
            try:
                if f.is_file():
                    f.unlink()
            except Exception:
                pass

    def update_elo_on_round_end(self, actual_sender: str, detector_won: bool) -> Dict:
        r_w = self.writer_elo
        r_d = self.detector_elo

        expected_d = 1.0 / (1.0 + 10.0 ** ((r_w - r_d) / 400.0))
        expected_w = 1.0 - expected_d

        s_d = 1.0 if detector_won else 0.0
        s_w = 1.0 - s_d

        new_d = max(100, round(r_d + self.elo_k * (s_d - expected_d)))
        new_w = max(100, round(r_w + self.elo_k * (s_w - expected_w)))

        delta_d = new_d - r_d
        delta_w = new_w - r_w

        self.detector_elo = new_d
        self.writer_elo = new_w

        return {
            "writer_elo": self.writer_elo,
            "detector_elo": self.detector_elo,
            "writer_delta": delta_w,
            "detector_delta": delta_d,
            "detector_won": detector_won,
        }

    def _score_text_against_detector_pool(self, full_context_text: str) -> float:
        """تقييم نص ضد المُخمّن الحالي المُجمّد (70%) + أقدم نقطة حفظ (30%) لمنع النسيان الدوري."""
        input_ids = self._encode_tensor(full_context_text, max_length=256)
        self.detector_model.eval()
        with torch.no_grad():
            cur_prob, _ = self.detector_model.evaluate(input_ids, turn_ratio=0.5)
            cur_score = float(cur_prob.item())

            if self._detector_state_pool:
                if self._cached_checkpoint_detector is None:
                    self._cached_checkpoint_detector = DetectorModel(
                        vocab_size=self.tokenizer.vocab_size
                    )
                    self._cached_checkpoint_detector.load_state_dict(
                        self._detector_state_pool[-1]
                    )
                    self._cached_checkpoint_detector.eval()
                hist_prob = float(self._cached_checkpoint_detector(input_ids).item())
                return 0.7 * cur_score + 0.3 * hist_prob

            return cur_score

    def _train_detector_on_conversation(
        self, history: List[Dict], turn_count: int, detector_won: bool
    ) -> float:
        self.detector_model.train()
        self.detector_optimizer.zero_grad()

        total_loss = torch.tensor(0.0)
        total_turns = len(history)
        running_context = []

        for idx, msg in enumerate(history):
            running_context.append(f"{msg['masked_sender']}: {msg['content']}")
            text_context = "\n".join(running_context)
            input_ids = self._encode_tensor(text_context, max_length=256)

            target_human = torch.tensor(
                [[1.0 if msg["actual_sender"] == "human" else 0.0]],
                dtype=torch.float32,
            )
            turn_ratio = (idx + 1) / float(settings.MAX_TURNS)
            human_prob, stop_prob = self.detector_model.evaluate(
                input_ids, turn_ratio=turn_ratio
            )

            weight = self.reward_system.turn_loss_weight(idx, total_turns)
            cls_loss = self.bce_loss(human_prob, target_human) * weight

            is_last = idx == total_turns - 1
            if is_last:
                stop_target = torch.tensor(
                    [[1.0 if detector_won else 0.0]], dtype=torch.float32
                )
                stop_loss = self.bce_loss(stop_prob, stop_target) * 0.5
            else:
                stop_loss = torch.tensor(0.0)

            total_loss = total_loss + cls_loss + stop_loss

        total_loss = total_loss / max(1, total_turns)
        total_loss.backward()
        torch.nn.utils.clip_grad_norm_(self.detector_model.parameters(), 1.0)
        self.detector_optimizer.step()
        self.detector_model.eval()
        self.training_steps_detector += 1

        return round(float(total_loss.item()), 4)

    def _train_writer_grpo_and_attribution(
        self, history: List[Dict], final_human_pct: int
    ) -> float:
        """
        تدريب فهيم (الكاتب) بالدمج بين:
        1) GRPO (Group Relative Policy Optimization): توليد 4 ردود مرشحة على سياق المحادثة
           ومقارنتها نسبياً ضد متوسط المجموعة بحيث يحصل أفضل رد على مكافأة موجبة دائماً!
        2) Token-Level Prefix Attribution: فحص رد فهيم كلمة بكلمة ضد المُخمّن المُجمّد
           بحيث تعرف كل كلمة بالضبط هل رفعت ثقة المُخمّن (مكافأة موجبة) أم فضحت فهيم (عقوبة)!
        """
        # بناء سياق المحادثة الذي سبق آخر رد لفهيم
        writer_indices = [
            i for i, m in enumerate(history) if m.get("actual_sender") == "generator"
        ]
        if writer_indices:
            last_w_idx = writer_indices[-1]
            prior_msgs = history[:last_w_idx]
            actual_writer_msg = history[last_w_idx]["content"]
            writer_masked_name = history[last_w_idx]["masked_sender"]
        else:
            prior_msgs = history
            actual_writer_msg = ""
            writer_masked_name = "USER2"

        prior_context_str = "\n".join(
            [f"{m['masked_sender']}: {m['content']}" for m in prior_msgs]
        )
        prompt_text = prior_context_str if prior_context_str else "مرحباً"
        prompt_ids = self._encode_tensor(prompt_text, max_length=128)
        prompt_len = prompt_ids.shape[1]

        top_items = self.human_token_counts.most_common(150)
        lex_ids = [tid for tid, _ in top_items]
        lex_counts = [cnt for _, cnt in top_items]
        active_vocab = self.tokenizer.active_vocab_size

        # --- الجزء 1: GRPO — توليد K=4 ردود مرشحة وتقييمها ضد المُخمّن المُجمّد ---
        candidates = []
        cand_rewards = []
        temps = [0.7, 0.9, 1.1, 1.3]

        for temp in temps:
            gen_ids, _ = self.writer_model.generate(
                prompt_ids,
                max_new_tokens=6,
                lexicon_token_ids=lex_ids,
                lexicon_counts=lex_counts,
                use_human_lexicon=bool(lex_ids),
                active_vocab_size=active_vocab,
                temperature=temp,
            )
            new_toks = gen_ids[0, prompt_len:].tolist()
            if not new_toks:
                continue
            cand_text = self.tokenizer.decode(new_toks, skip_special_tokens=True)
            full_eval_text = (
                f"{prior_context_str}\n{writer_masked_name}: {cand_text}"
                if prior_context_str
                else f"{writer_masked_name}: {cand_text}"
            )
            score = self._score_text_against_detector_pool(full_eval_text)
            step_pen = self.reward_system.calculate_step_penalty(len(new_toks))
            candidates.append((gen_ids, new_toks, cand_text, round(score * 100, 1)))
            cand_rewards.append(score + step_pen)

        if not candidates:
            return 0.0

        # حساب الميزة القائمة على الترتيب (Rank-based Advantage) لضمان تدفق التدرج ومنع جمود التعلّم
        n_cands = len(cand_rewards)
        if n_cands <= 1:
            advantages = [0.0] * n_cands
        else:
            sorted_indices = sorted(
                range(n_cands), key=lambda i: cand_rewards[i], reverse=True
            )
            base_ranks = [
                1.0 - (2.0 * r / (n_cands - 1)) for r in range(n_cands)
            ]
            raw_advantages = [0.0] * n_cands
            i = 0
            while i < n_cands:
                j = i
                while (
                    j < n_cands
                    and abs(cand_rewards[sorted_indices[j]] - cand_rewards[sorted_indices[i]])
                    < 1e-6
                ):
                    j += 1
                tied_avg = sum(base_ranks[i:j]) / (j - i)
                for k in range(i, j):
                    raw_advantages[sorted_indices[k]] = round(tied_avg, 4)
                i = j
            advantages = raw_advantages

        self.writer_model.train()
        self.writer_optimizer.zero_grad()

        total_policy_loss = torch.tensor(0.0)
        loss_terms = 0

        # تحديث أوزان فهيم على المرشحين الأربعة بـ GRPO (تدريب الرأسين: token_head و stop_head)
        for (gen_ids, new_toks, _, _), adv in zip(candidates, advantages):
            if abs(adv) < 1e-4:
                continue
            seq_log_prob = torch.tensor(0.0)
            num_steps = min(len(new_toks), 8)
            for step_i in range(num_steps):
                target_tok = new_toks[step_i]
                prefix = gen_ids[:, : prompt_len + step_i]
                if lex_ids:
                    logits, stop_logit, _ = self.writer_model.forward_with_human_lexicon(
                        prefix,
                        lexicon_token_ids=lex_ids,
                        lexicon_counts=lex_counts,
                        active_vocab_size=active_vocab,
                    )
                else:
                    logits, stop_logit = self.writer_model.forward(
                        prefix, active_vocab_size=active_vocab
                    )
                log_probs = torch.log_softmax(logits, dim=-1)

                # تدريب رأس التوقف stop_head ليتعلم فهيم حرية اختيار طول الجملة (قصيرة أو طويلة)
                is_last_token = (step_i == len(new_toks) - 1)
                p_stop = torch.sigmoid(stop_logit[0, 0])
                if is_last_token:
                    stop_lp = torch.log(p_stop.clamp(min=1e-7))
                else:
                    stop_lp = torch.log((1.0 - p_stop).clamp(min=1e-7))

                seq_log_prob = seq_log_prob + log_probs[0, target_tok] + 0.5 * stop_lp

            avg_lp = seq_log_prob / max(1, num_steps)
            total_policy_loss = total_policy_loss + (-avg_lp * float(adv))
            loss_terms += 1

        # --- الجزء 2: Token-Level Prefix Attribution على رد فهيم الفعلي في الجولة ---
        token_deltas = []
        if actual_writer_msg.strip():
            reply_ids = self.tokenizer.encode(
                actual_writer_msg, add_special_tokens=False, max_length=10
            )
            if len(reply_ids) >= 1:
                base_score = (
                    self._score_text_against_detector_pool(prior_context_str)
                    if prior_context_str
                    else 0.5
                )
                prev_score = base_score
                running_reply_ids = []
                prefix_tensor = prompt_ids.clone()

                num_reply_toks = min(len(reply_ids), 8)
                for step_idx, tok_id in enumerate(reply_ids[:num_reply_toks]):
                    running_reply_ids.append(tok_id)
                    partial_text = self.tokenizer.decode(
                        running_reply_ids, skip_special_tokens=True
                    )
                    eval_text = (
                        f"{prior_context_str}\n{writer_masked_name}: {partial_text}"
                        if prior_context_str
                        else f"{writer_masked_name}: {partial_text}"
                    )
                    cur_score = self._score_text_against_detector_pool(eval_text)
                    delta = cur_score - prev_score  # المكافأة الخاصة بهذه الكلمة وحدها!
                    token_deltas.append(round(delta * 100, 1))

                    if lex_ids:
                        logits, stop_logit, _ = self.writer_model.forward_with_human_lexicon(
                            prefix_tensor,
                            lexicon_token_ids=lex_ids,
                            lexicon_counts=lex_counts,
                            active_vocab_size=active_vocab,
                        )
                    else:
                        logits, stop_logit = self.writer_model.forward(
                            prefix_tensor, active_vocab_size=active_vocab
                        )
                    log_probs = torch.log_softmax(logits, dim=-1)

                    # تعزيز الكلمات التي رفعت نسبة الإنسان ومعاقبة الكلمات التي فضحت فهيم
                    is_last_reply_tok = (step_idx == num_reply_toks - 1)
                    p_stop = torch.sigmoid(stop_logit[0, 0])
                    stop_lp = torch.log(p_stop.clamp(min=1e-7)) if is_last_reply_tok else torch.log((1.0 - p_stop).clamp(min=1e-7))

                    total_policy_loss = total_policy_loss + (
                        -log_probs[0, tok_id] * float(delta) * 2.0
                    ) + (-stop_lp * float(delta) * 0.5)
                    loss_terms += 1

                    prev_score = cur_score
                    next_t = torch.tensor([[tok_id]], dtype=torch.long)
                    prefix_tensor = torch.cat([prefix_tensor, next_t], dim=1)

        if loss_terms == 0:
            self.writer_model.eval()
            return 0.0

        final_loss = total_policy_loss / loss_terms
        final_loss.backward()
        torch.nn.utils.clip_grad_norm_(self.writer_model.parameters(), 1.0)
        self.writer_optimizer.step()
        self.writer_model.eval()
        self.training_steps_writer += 1

        best_cand = max(candidates, key=lambda c: c[3])
        worst_cand = min(candidates, key=lambda c: c[3])
        self.last_grpo_summary = {
            "num_candidates": len(candidates),
            "best_reply": best_cand[2],
            "best_score_pct": best_cand[3],
            "worst_score_pct": worst_cand[3],
            "token_deltas": token_deltas,
        }

        return round(float(final_loss.item()), 4)

    def _check_phase_transition(self) -> Optional[Dict]:
        # اشتراط اكتمال نافذة الـ 10 جولات كاملة قبل الانتقال من طور لآخر
        if len(self.recent_round_outcomes) < self.window_size:
            return None

        acc = self.sliding_window_accuracy
        now_str = datetime.now().strftime("%H:%M:%S")

        if (
            self.training_phase == "detector"
            and acc >= settings.DETECTOR_TARGET_ACCURACY
        ):
            cp_id = len(self.detector_checkpoints) + 1
            state_copy = deepcopy(self.detector_model.state_dict())
            self._detector_state_pool.append(state_copy)
            if len(self._detector_state_pool) > 3:
                self._detector_state_pool.pop(0)

            self._cached_checkpoint_detector = DetectorModel(
                vocab_size=self.tokenizer.vocab_size
            )
            self._cached_checkpoint_detector.load_state_dict(state_copy)
            self._cached_checkpoint_detector.eval()

            try:
                torch.save(state_copy, STORAGE_DIR / f"detector_cp_{cp_id}.pt")
            except Exception:
                pass

            cp_meta = {
                "id": f"D-CP#{cp_id}",
                "model": "detector",
                "generation": self.generation,
                "accuracy_at_save": acc,
                "elo": self.detector_elo,
                "saved_at": now_str,
            }
            self.detector_checkpoints.append(cp_meta)
            self.training_phase = "writer"
            # الإبقاء على نافذة آخر 10 جولات متحركة باستمرار بدون تصفيرها عند تبديل الطور
            return {
                "event": "checkpoint_created",
                "checkpoint": cp_meta,
                "new_phase": "writer",
            }

        if (
            self.training_phase == "writer"
            and acc <= settings.WRITER_TARGET_ACCURACY
        ):
            cp_id = len(self.writer_checkpoints) + 1
            try:
                torch.save(
                    self.writer_model.state_dict(),
                    STORAGE_DIR / f"writer_cp_{cp_id}.pt",
                )
            except Exception:
                pass

            cp_meta = {
                "id": f"W-CP#{cp_id}",
                "model": "writer",
                "generation": self.generation,
                "detector_accuracy_at_save": acc,
                "elo": self.writer_elo,
                "saved_at": now_str,
            }
            self.writer_checkpoints.append(cp_meta)
            self.generation += 1
            self.training_phase = "detector"
            # الإبقاء على نافذة آخر 10 جولات متحركة باستمرار بدون تصفيرها عند تبديل الطور
            return {
                "event": "checkpoint_created",
                "checkpoint": cp_meta,
                "new_phase": "detector",
            }

        return None

    def finalize_round(
        self,
        history: List[Dict],
        final_human_pct: int,
        actual_sender: str,
        turn_count: int,
    ) -> Dict:
        guessed_human = final_human_pct > 50
        is_human = actual_sender == "human"
        detector_won = guessed_human == is_human

        # حساب نسبة ثقة المُخمّن في الإجابة الصحيحة (1% إلى 99%):
        # فوز بثقة 99% يُحسب 99%، وفوز بثقة 51% يُحسب 51% فقط بدلاً من 100%!
        detector_correct_pct = (
            float(final_human_pct) if is_human else float(100 - final_human_pct)
        )

        self.total_completed_rounds += 1
        self.recent_round_outcomes.append(detector_correct_pct)
        acc_snapshot = self.sliding_window_accuracy

        elo_info = self.update_elo_on_round_end(actual_sender, detector_won)
        wait_penalty = round(self.reward_system.calculate_wait_penalty(turn_count), 3)

        loss_value = 0.0
        trained_model = self.training_phase
        if self.training_phase == "detector":
            loss_value = self._train_detector_on_conversation(
                history, turn_count, detector_won
            )
        else:
            loss_value = self._train_writer_grpo_and_attribution(
                history, final_human_pct
            )

        transition = self._check_phase_transition()

        self.round_history.append(
            {
                "round": self.total_completed_rounds,
                "writer_elo": self.writer_elo,
                "detector_elo": self.detector_elo,
                "window_accuracy": acc_snapshot,
                "phase": trained_model,
                "checkpoint_saved": transition is not None,
            }
        )
        if len(self.round_history) > 100:
            self.round_history = self.round_history[-100:]

        self.save_to_disk()

        return {
            "round_number": self.total_completed_rounds,
            "detector_won": detector_won,
            "final_human_pct": final_human_pct,
            "final_leaning": "human" if guessed_human else "robot",
            "actual_sender": actual_sender,
            "turns_survived": turn_count,
            "wait_penalty": wait_penalty,
            "trained_model": trained_model,
            "training_loss": loss_value,
            "elo": elo_info,
            "transition": transition,
            "grpo_summary": self.last_grpo_summary if trained_model == "writer" else None,
        }

    def run_surrogate_distillation(self, num_rounds: int = 5) -> Dict:
        teacher_params = sum(p.numel() for p in self.writer_model.parameters())
        student_model = WriterModel(
            vocab_size=self.tokenizer.vocab_size,
            embed_dim=128,
            num_heads=4,
            num_layers=2,
        )
        student_params = sum(p.numel() for p in student_model.parameters())
        student_opt = optim.Adam(student_model.parameters(), lr=3e-4)

        teacher_size_mb = round(teacher_params * 4 / (1024**2), 2)
        student_size_mb = round(student_params * 4 / (1024**2), 2)
        compression_ratio = round(teacher_params / max(1, student_params), 2)

        seed_prompts = ["السلام عليكم", "كيف الحال", "وش الأخبار", "هلا والله", "مساء الخير"]
        student_scores = []
        active_vocab = self.tokenizer.active_vocab_size

        self.detector_model.eval()
        self.writer_model.eval()

        for i in range(max(1, min(num_rounds, 10))):
            seed = seed_prompts[i % len(seed_prompts)]
            input_ids = self._encode_tensor(seed, max_length=64)

            teacher_out, _ = self.writer_model.generate(
                input_ids,
                max_new_tokens=6,
                use_human_lexicon=False,
                active_vocab_size=active_vocab,
            )

            student_model.train()
            student_opt.zero_grad()
            token_logits, _ = student_model.forward(
                input_ids, active_vocab_size=active_vocab
            )
            next_token = torch.argmax(token_logits, dim=-1).unsqueeze(0)
            student_seq = torch.cat([input_ids, next_token], dim=1)

            with torch.no_grad():
                human_prob, _ = self.detector_model.evaluate(student_seq, turn_ratio=0.5)
                pct = prob_to_non_neutral_pct(human_prob.item())
                student_scores.append(pct)

            target_token = teacher_out[
                0, min(input_ids.shape[1], teacher_out.shape[1] - 1)
            ]
            distill_loss = nn.functional.cross_entropy(
                token_logits, target_token.unsqueeze(0)
            )
            distill_loss.backward()
            student_opt.step()

        avg_student_pct = round(sum(student_scores) / max(1, len(student_scores)), 1)
        report = {
            "rounds_executed": len(student_scores),
            "teacher_params": f"{teacher_params:,}",
            "teacher_size_mb": f"{teacher_size_mb} MB",
            "student_params": f"{student_params:,}",
            "student_size_mb": f"{student_size_mb} MB",
            "compression_ratio": f"{compression_ratio}x",
            "student_scores": student_scores,
            "avg_human_likeness_pct": avg_student_pct,
            "completed_at": datetime.now().strftime("%H:%M:%S"),
        }
        self.last_distillation_report = report
        self.save_to_disk()
        return report

    def get_status(self) -> Dict:
        target = (
            settings.DETECTOR_TARGET_ACCURACY
            if self.training_phase == "detector"
            else settings.WRITER_TARGET_ACCURACY
        )
        return {
            "generation": self.generation,
            "writer_generation": len(self.writer_checkpoints) + 1,
            "detector_generation": len(self.detector_checkpoints) + 1,
            "training_phase": self.training_phase,
            "active_model": self.training_phase,
            "frozen_model": "writer" if self.training_phase == "detector" else "detector",
            "sliding_window_accuracy": self.sliding_window_accuracy,
            "window_rounds": len(self.recent_round_outcomes),
            "window_size": self.window_size,
            "target_accuracy": target,
            "writer_elo": self.writer_elo,
            "detector_elo": self.detector_elo,
            "total_completed_rounds": self.total_completed_rounds,
            "training_steps_detector": self.training_steps_detector,
            "training_steps_writer": self.training_steps_writer,
            "detector_checkpoints": self.detector_checkpoints,
            "writer_checkpoints": self.writer_checkpoints,
            "round_history": self.round_history[-30:],
            "max_turns": settings.MAX_TURNS,
            "wait_penalty": settings.WAIT_PENALTY,
            "active_vocab_size": self.tokenizer.active_vocab_size,
            "learned_words_count": self.tokenizer.learned_words_count,
            "max_vocab_size": self.tokenizer.max_vocab_size,
            "last_distillation": self.last_distillation_report,
            "last_grpo": self.last_grpo_summary,
        }
