import math
import torch
import torch.nn as nn
from typing import List, Optional, Tuple


class WriterModel(nn.Module):
    """
    النموذج الكاتب - فهيم (Writer Model):
    - مبني من الصفر على TransformerEncoder مع Positional Embedding و Weight Tying.
    - يتعلم حرية اختيار طول الجملة (قصيرة أو طويلة) عبر تدريب رأس التوقف (stop_head) في GRPO.
    """

    def __init__(
        self,
        vocab_size: int,
        embed_dim: int = 256,
        num_heads: int = 8,
        num_layers: int = 4,
        max_seq_len: int = 512,
    ):
        super(WriterModel, self).__init__()

        self.vocab_size = vocab_size
        self.embed_dim = embed_dim
        self.max_seq_len = max_seq_len

        # تضمين الرموز + تضمين المواقع (لإدراك ترتيب الكلمات في الجملة)
        self.embedding = nn.Embedding(vocab_size, embed_dim)
        self.pos_embedding = nn.Embedding(max_seq_len, embed_dim)
        self.layer_norm = nn.LayerNorm(embed_dim)

        encoder_layer = nn.TransformerEncoderLayer(
            d_model=embed_dim,
            nhead=num_heads,
            dim_feedforward=512,
            activation="gelu",
            batch_first=True,
        )
        self.transformer = nn.TransformerEncoder(
            encoder_layer, num_layers=num_layers
        )

        # Output 1: Token prediction مع Weight Tying
        self.token_head = nn.Linear(embed_dim, vocab_size, bias=True)
        self.token_head.weight = self.embedding.weight

        # Output 2: Frequency-Aware Human Lexicon Mechanism
        self.copy_gate = nn.Linear(embed_dim, 1)
        self.copy_query = nn.Linear(embed_dim, embed_dim)

        # Output 3: Stop decision (يتحكم بحرية طول الجملة: قصيرة أو طويلة)
        self.stop_head = nn.Sequential(
            nn.Linear(embed_dim, 64),
            nn.GELU(),
            nn.Linear(64, 1),
        )

    @torch.no_grad()
    def init_new_word_embedding(
        self, new_id: int, char_ids: Optional[List[int]] = None
    ):
        if new_id >= self.vocab_size:
            return
        valid_chars = (
            [c for c in char_ids if 0 <= c < self.vocab_size] if char_ids else []
        )
        if not valid_chars:
            # تهيئة الرموز الذاتية المستقلة (مثل الإيموجيات) بتوزيع طبيعي متزن
            self.embedding.weight[new_id].normal_(mean=0.0, std=0.02)
            return
        char_tensor = torch.tensor(
            valid_chars, dtype=torch.long, device=self.embedding.weight.device
        )
        mean_vec = self.embedding.weight[char_tensor].mean(dim=0)
        self.embedding.weight[new_id].copy_(mean_vec)

    def _encode_sequence(self, x: torch.Tensor) -> torch.Tensor:
        seq_len = x.shape[1]
        positions = torch.arange(
            0, seq_len, dtype=torch.long, device=x.device
        ).clamp(max=self.max_seq_len - 1)
        embedded = self.embedding(x) + self.pos_embedding(positions).unsqueeze(0)
        embedded = self.layer_norm(embedded)
        return self.transformer(embedded)

    def _mask_inactive_vocab(
        self, logits: torch.Tensor, active_vocab_size: Optional[int]
    ) -> torch.Tensor:
        if active_vocab_size is None or active_vocab_size >= self.vocab_size:
            return logits
        masked = logits.clone()
        masked[:, active_vocab_size:] = -1e9
        masked[:, :5] = -1e9
        return masked

    def forward(
        self, x: torch.Tensor, active_vocab_size: Optional[int] = None
    ):
        features = self._encode_sequence(x)
        last_hidden = features[:, -1, :]

        token_logits = self.token_head(last_hidden)
        token_logits = self._mask_inactive_vocab(token_logits, active_vocab_size)
        stop_logit = self.stop_head(last_hidden)

        return token_logits, stop_logit

    def forward_with_human_lexicon(
        self,
        x: torch.Tensor,
        lexicon_token_ids: Optional[List[int]] = None,
        lexicon_counts: Optional[List[int]] = None,
        active_vocab_size: Optional[int] = None,
    ):
        features = self._encode_sequence(x)
        last_hidden = features[:, -1, :]

        token_logits = self.token_head(last_hidden)
        token_logits = self._mask_inactive_vocab(token_logits, active_vocab_size)
        stop_logit = self.stop_head(last_hidden)

        if not lexicon_token_ids or not lexicon_counts:
            return token_logits, stop_logit, 0.0

        device = x.device
        p_lexicon = torch.sigmoid(self.copy_gate(last_hidden))[0, 0]

        lex_ids_tensor = torch.tensor(
            lexicon_token_ids, dtype=torch.long, device=device
        )
        freq_weights = torch.tensor(
            [math.log1p(max(1, c)) for c in lexicon_counts],
            dtype=last_hidden.dtype,
            device=device,
        )

        lex_embs = self.embedding(lex_ids_tensor)
        query = self.copy_query(last_hidden)
        attn_scores = (
            torch.matmul(query, lex_embs.T)[0] / (self.embed_dim**0.5)
        )
        combined_scores = attn_scores + freq_weights
        lexicon_probs = torch.softmax(combined_scores, dim=-1)

        vocab_probs = torch.softmax(token_logits[0], dim=-1)
        final_probs = (1.0 - p_lexicon) * vocab_probs
        final_probs = final_probs.clone()
        final_probs.index_add_(0, lex_ids_tensor, p_lexicon * lexicon_probs)

        final_logits = torch.log(final_probs.clamp(min=1e-9)).unsqueeze(0)
        final_logits = self._mask_inactive_vocab(final_logits, active_vocab_size)
        return final_logits, stop_logit, float(p_lexicon.item())

    @torch.inference_mode()
    def generate(
        self,
        input_ids: torch.Tensor,
        max_new_tokens: int = 8,
        lexicon_token_ids: Optional[List[int]] = None,
        lexicon_counts: Optional[List[int]] = None,
        use_human_lexicon: bool = True,
        active_vocab_size: Optional[int] = None,
        temperature: float = 0.9,
    ) -> Tuple[torch.Tensor, int]:
        """
        توليد رد مع قرار توقف احتمالي حر من stop_head:
        يسمح لفهيم بتجربة وتعلم كتابة جمل قصيرة (كلمة أو كلمتين) أو جمل طويلة (حتى max_new_tokens)
        حسب ما ينجح في خداع المُخمّن.
        """
        self.eval()
        current_ids = input_ids.clone()
        reused_count = 0
        generated_so_far: List[int] = []
        lex_set = (
            set(lexicon_token_ids)
            if (use_human_lexicon and lexicon_token_ids)
            else set()
        )
        eff_vocab = active_vocab_size or self.vocab_size

        for step in range(max_new_tokens):
            if use_human_lexicon and lexicon_token_ids and lexicon_counts:
                final_logits, stop_logit, _ = self.forward_with_human_lexicon(
                    current_ids,
                    lexicon_token_ids=lexicon_token_ids,
                    lexicon_counts=lexicon_counts,
                    active_vocab_size=eff_vocab,
                )
            else:
                final_logits, stop_logit = self.forward(
                    current_ids, active_vocab_size=eff_vocab
                )

            logits_vec = final_logits[0].clone()
            for prev_id in generated_so_far[-3:]:
                logits_vec[prev_id] -= 2.5

            probs = torch.softmax(logits_vec / max(0.2, temperature), dim=-1)
            k = min(20, max(1, eff_vocab - 5))
            top_probs, top_indices = torch.topk(probs, k=k)
            top_sum = top_probs.sum()
            if top_sum.item() <= 0:
                next_token_val = int(top_indices[0].item())
            else:
                top_probs = top_probs / top_sum
                sampled_idx = torch.multinomial(top_probs, num_samples=1)
                next_token_val = int(top_indices[sampled_idx].item())

            next_token_id = torch.tensor(
                [[next_token_val]],
                dtype=torch.long,
                device=current_ids.device,
            )
            if next_token_val in lex_set:
                reused_count += 1
            generated_so_far.append(next_token_val)
            current_ids = torch.cat([current_ids, next_token_id], dim=1)

            # قرار التوقف الاحتمالي بعد الكلمة الأولى فصاعداً (بين 10% و85% لضمان حرية الأطوال القصيرة والطويلة)
            stop_prob = float(
                torch.sigmoid(stop_logit[0, 0]).clamp(min=0.10, max=0.85).item()
            )
            if torch.rand(1).item() < stop_prob:
                break

        return current_ids, reused_count
