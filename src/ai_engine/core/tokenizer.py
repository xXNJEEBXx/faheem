import json
from pathlib import Path
import re
from typing import Dict, List, Optional, Tuple


class DynamicHybridTokenizer:
    """
    مقسّم رموز هجين ديناميكي مبني من الصفر (Dynamic Self-Growing Hybrid Tokenizer):
    - يبدأ بالحروف العربية والإنجليزية الأساسية والمسافات وعلامات الترقيم وقائمة الإيموجيات الشائعة.
    - يدعم قراءة وتوليد الإيموجيات التعبيرية (😂، 👍، ❤️، 🇸🇦، 🔥...).
    - يضيف أي كلمة سعودية/عربية أو إيموجي جديد يكتبه الإنسان تلقائياً فوراً كرمز مستقل في القاموس.
    - يدعم تهيئة أوزان الكلمة بمتوسط أوزان حروفها، وتهيئة الإيموجيات المستقلة بتوزيع طبيعي متزن.
    """

    PAD_TOKEN = "<PAD>"
    UNK_TOKEN = "<UNK>"
    BOS_TOKEN = "<BOS>"
    EOS_TOKEN = "<EOS>"
    SEP_TOKEN = "<SEP>"

    # الحروف العربية الصرفة فقط
    AR_LETTERS = r"\u0621-\u064A\u0671-\u06D3"

    # تعبير نمطي شامل لاكتشاف الإيموجيات بجميع أنواعها (بما في ذلك الأعلام والقلوب والمعدلات)
    EMOJI_PATTERN_RAW = (
        r"(?:"
        r"[\U0001F1E6-\U0001F1FF]{2}"     # أعلام الدول (مثل 🇸🇦)
        r"|[\U00010000-\U0010FFFF]"       # إيموجيات يونيكود القياسية (😂، 👍، 🔥...)
        r"|[\u2600-\u27BF]"               # رموز ودينغباتس (❤، ✨، ⚡...)
        r"|[\u2300-\u23FF]"               # رموز تقنية (⏳، ⏰...)
        r"|[\u2B50\u2B55]"                # نجوم ودوائر (⭐...)
        r")(?:[\uFE00-\uFE0F])?"          # محدد الهيئة الاختياري (Variation Selector مثل ❤️)
        r"(?:[\U0001F3FB-\U0001F3FF])?"    # لون البشرة الاختياري (Skin Tone Modifiers)
        r"(?:\u200D(?:"                   # تسلسلات ZWJ المركبة
        r"[\U00010000-\U0010FFFF]|[\u2600-\u27BF]"
        r")(?:[\uFE00-\uFE0F])?(?:[\U0001F3FB-\U0001F3FF])?)*"
    )
    EMOJI_REGEX = re.compile(rf"^{EMOJI_PATTERN_RAW}$")

    WORD_PATTERN = re.compile(
        rf"{EMOJI_PATTERN_RAW}|[{AR_LETTERS}a-zA-Z0-9_]+|\s+|#[^{AR_LETTERS}a-zA-Z0-9_\s]+|[^{AR_LETTERS}a-zA-Z0-9_\s]+"
    )
    IS_WORD_PATTERN = re.compile(rf"^[{AR_LETTERS}a-zA-Z0-9_]+$")

    # قائمة الإيموجيات الشائعة جداً في المحادثات العربية والسعودية
    POPULAR_EMOJIS: List[str] = [
        # ضحك وفرح ومرح
        "😂", "🤣", "😅", "😆", "😁", "🙂", "😉",
        # تحيات وموافقات وإشارات
        "👋", "👍", "✋", "🤝", "🙏", "✌️", "🤙", "👏", "👌", "💪", "🫡",
        # قلوب ومشاعر
        "❤️", "🤍", "💚", "🖤", "💔", "😍", "🥰", "🥺", "😭",
        # تعبيرات وردود أفعال
        "😎", "🤔", "🧐", "🤐", "😴", "🙄",
        # رموز حماسية وثقافية وسعودية
        "🔥", "🇸🇦", "✨", "💯", "⭐", "☕", "🚗", "⚡", "🏆", "✅", "❌", "🎉", "💐", "🌹",
    ]

    def __init__(self, max_vocab_size: int = 8192):
        self.max_vocab_size = max_vocab_size
        self.id_to_token: List[str] = []
        self.token_to_id: Dict[str, int] = {}
        self.base_vocab_size: int = 0
        self._init_base_vocab()

    @classmethod
    def is_emoji(cls, token: str) -> bool:
        if not token:
            return False
        return bool(cls.EMOJI_REGEX.match(token))

    def _init_base_vocab(self):
        self.id_to_token = []
        self.token_to_id = {}

        base_tokens = [
            self.PAD_TOKEN,
            self.UNK_TOKEN,
            self.BOS_TOKEN,
            self.EOS_TOKEN,
            self.SEP_TOKEN,
            " ",
            "\n",
        ]

        # جميع الحروف العربية الأساسية وأشكال الهمزة والتاء المربوطة والألف المقصورة
        arabic_chars = list(
            "ابتثجحخدذرزسشصضطظعغفقكلمنهويأإآةىؤئء"
        )
        # أرقام وعلامات ترقيم شائعة
        digits_and_punct = list("0123456789٠١٢٣٤٥٦٧٨٩؟?!.,،:;-_()\"'")
        # حروف إنجليزية صغيرة وكبيرة (لدعم USER1/USER2 أو أي نص إنجليزي)
        english_chars = list("abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ")

        for tok in base_tokens + arabic_chars + digits_and_punct + english_chars + self.POPULAR_EMOJIS:
            if tok not in self.token_to_id:
                self.token_to_id[tok] = len(self.id_to_token)
                self.id_to_token.append(tok)

        self.base_vocab_size = len(self.id_to_token)

    @property
    def pad_id(self) -> int:
        return self.token_to_id[self.PAD_TOKEN]

    @property
    def unk_id(self) -> int:
        return self.token_to_id[self.UNK_TOKEN]

    @property
    def bos_id(self) -> int:
        return self.token_to_id[self.BOS_TOKEN]

    @property
    def eos_id(self) -> int:
        return self.token_to_id[self.EOS_TOKEN]

    @property
    def sep_id(self) -> int:
        return self.token_to_id[self.SEP_TOKEN]

    @property
    def special_ids(self) -> set:
        return {self.pad_id, self.unk_id, self.bos_id, self.eos_id, self.sep_id}

    @property
    def vocab_size(self) -> int:
        """السعة القصوى المحجوزة في مصفوفة التضمين (ثابتة لمنع إعادة بناء النموذج)."""
        return self.max_vocab_size

    @property
    def active_vocab_size(self) -> int:
        """عدد الرموز النشطة حالياً (حروف أساسية + إيموجيات + كلمات مكتسبة من المحادثات)."""
        return len(self.id_to_token)

    @property
    def learned_words_count(self) -> int:
        """عدد الكلمات والرموز المكتسبة تلقائياً من محادثات البشر."""
        return max(0, len(self.id_to_token) - self.base_vocab_size)

    def _char_ids_for_word(self, word: str) -> List[int]:
        ids = []
        for ch in word:
            ids.append(self.token_to_id.get(ch, self.unk_id))
        return ids if ids else [self.unk_id]

    def observe_human_text(self, text: str) -> List[Tuple[int, List[int]]]:
        """
        فحص نص بشري وإضافة أي كلمة جديدة أو إيموجي تلقائياً فوراً إلى القاموس.
        يرجع قائمة من (new_token_id, component_char_ids) لتهيئة الأوزان في الشبكة العصبية.
        """
        newly_added: List[Tuple[int, List[int]]] = []
        if not text:
            return newly_added

        for segment in self.WORD_PATTERN.findall(text):
            # رصد وإضافة أي إيموجي جديد يستخدمه الإنسان
            if self.is_emoji(segment):
                if segment not in self.token_to_id:
                    if len(self.id_to_token) < self.max_vocab_size:
                        new_id = len(self.id_to_token)
                        self.token_to_id[segment] = new_id
                        self.id_to_token.append(segment)
                        newly_added.append((new_id, []))
                continue

            if not self.IS_WORD_PATTERN.match(segment):
                continue
            word = segment.strip()
            if len(word) < 2 or not any(ch.isalpha() for ch in word):
                continue
            if word in self.token_to_id:
                continue
            if len(self.id_to_token) >= self.max_vocab_size:
                break

            char_ids = self._char_ids_for_word(word)
            new_id = len(self.id_to_token)
            self.token_to_id[word] = new_id
            self.id_to_token.append(word)
            newly_added.append((new_id, char_ids))

        return newly_added

    def encode_words_only(self, text: str) -> List[int]:
        """استخراج أرقام الكلمات والإيموجيات الحقيقية فقط (لتحديث معجم تكرار البشر)."""
        result: List[int] = []
        if not text:
            return result
        for segment in self.WORD_PATTERN.findall(text):
            if self.is_emoji(segment):
                if segment in self.token_to_id:
                    result.append(self.token_to_id[segment])
                continue
            if not self.IS_WORD_PATTERN.match(segment):
                continue
            word = segment.strip()
            if not word or not any(ch.isalpha() for ch in word):
                continue
            if word in self.token_to_id:
                result.append(self.token_to_id[word])
        return result

    def encode(
        self,
        text: str,
        add_special_tokens: bool = True,
        max_length: int = 256,
    ) -> List[int]:
        ids: List[int] = [self.bos_id] if add_special_tokens else []
        if text:
            for segment in self.WORD_PATTERN.findall(text):
                if segment in self.token_to_id:
                    ids.append(self.token_to_id[segment])
                elif segment.isspace():
                    if "\n" in segment:
                        ids.append(self.token_to_id["\n"])
                    else:
                        ids.append(self.token_to_id[" "])
                elif self.is_emoji(segment):
                    # إيموجي غير مسجل بعد في القاموس
                    ids.append(self.unk_id)
                else:
                    # تفكيك الكلمة غير الموجودة بعد أو الرموز المتلاصقة إلى حروف نظيفة
                    for ch in segment:
                        ids.append(self.token_to_id.get(ch, self.unk_id))

        if add_special_tokens:
            if len(ids) >= max_length:
                ids = ids[: max_length - 1]
            ids.append(self.eos_id)
        elif len(ids) > max_length:
            ids = ids[:max_length]

        return ids

    def decode(self, ids: List[int], skip_special_tokens: bool = True) -> str:
        parts: List[str] = []
        prev_was_word = False

        for tid in ids:
            idx = int(tid)
            if idx < 0 or idx >= len(self.id_to_token):
                continue
            tok = self.id_to_token[idx]
            if skip_special_tokens and idx in self.special_ids:
                continue

            is_emoji_tok = self.is_emoji(tok)
            is_word_tok = (idx >= self.base_vocab_size) and not is_emoji_tok

            # إضافة مسافة تلقائية بين كلمتين كاملتين أو بين كلمة وإيموجي
            if (is_word_tok or is_emoji_tok) and prev_was_word:
                parts.append(" ")
            elif is_word_tok and parts and not parts[-1].endswith((" ", "\n")):
                # إذا سبق الكلمة الكاملة حرف مفرد بدون مسافة، نفصل بينهما بمسافة لوضوح القراءة
                if parts[-1] not in (" ", "\n"):
                    parts.append(" ")

            parts.append(tok)
            prev_was_word = is_word_tok or is_emoji_tok

        text = "".join(parts)
        text = re.sub(r" {2,}", " ", text)
        return text.strip()

    def save(self, path: Path):
        payload = {
            "max_vocab_size": self.max_vocab_size,
            "base_vocab_size": self.base_vocab_size,
            "id_to_token": self.id_to_token,
        }
        path.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")

    def load(self, path: Path) -> bool:
        if not path.exists():
            return False
        try:
            payload = json.loads(path.read_text(encoding="utf-8"))
            tokens = payload.get("id_to_token")
            if isinstance(tokens, list) and len(tokens) >= 50:
                self.id_to_token = tokens
                self.token_to_id = {tok: i for i, tok in enumerate(tokens)}
                self.base_vocab_size = int(payload.get("base_vocab_size", self.base_vocab_size))

                # إدراج الإيموجيات الشائعة تلقائياً إن لم تكن مضافة بعد دون تغيير أرقام الرموز القديمة
                for em in self.POPULAR_EMOJIS:
                    if em not in self.token_to_id and len(self.id_to_token) < self.max_vocab_size:
                        nid = len(self.id_to_token)
                        self.token_to_id[em] = nid
                        self.id_to_token.append(em)
                return True
        except Exception as exc:
            print(f"[Tokenizer] Warning: could not load vocab.json: {exc}")
        return False
