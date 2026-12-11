from typing import List, Optional
import torch
import torch.nn as nn


class DetectorModel(nn.Module):
    """
    النموذج الكاشف / المُخمّن (Detector Model):
    - مزود بـ Positional Embedding و LayerNorm لإدراك ترتيب الكلمات في الجملة.
    - يستخدم دالة تنشيط GELU ودمج (المتوسط العام + آخر رمز) لمنع ظاهرة موت العصبونات (Dead ReLU)
      وضمان حساسية التقييم لكل كلمة يضيفها أو يغيرها فهيم.
    """

    def __init__(
        self,
        vocab_size: int,
        embed_dim: int = 256,
        num_heads: int = 8,
        num_layers: int = 4,
        max_seq_len: int = 512,
    ):
        super(DetectorModel, self).__init__()

        self.vocab_size = vocab_size
        self.max_seq_len = max_seq_len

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

        # رأس التصنيف الثنائي مع LayerNorm + GELU لمنع التشبّع وموت العصبونات
        self.classifier = nn.Sequential(
            nn.LayerNorm(embed_dim * 2),
            nn.Linear(embed_dim * 2, 64),
            nn.GELU(),
            nn.Linear(64, 1),
            nn.Sigmoid(),
        )

        # رأس قرار إنهاء المحادثة
        self.stop_head = nn.Sequential(
            nn.LayerNorm(embed_dim * 2 + 1),
            nn.Linear(embed_dim * 2 + 1, 64),
            nn.GELU(),
            nn.Linear(64, 1),
            nn.Sigmoid(),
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

    def forward(self, x: torch.Tensor):
        human_prob, _ = self.evaluate(x)
        return human_prob

    def evaluate(self, x: torch.Tensor, turn_ratio: float = 0.5):
        seq_len = x.shape[1]
        positions = torch.arange(
            0, seq_len, dtype=torch.long, device=x.device
        ).clamp(max=self.max_seq_len - 1)
        embedded = self.embedding(x) + self.pos_embedding(positions).unsqueeze(0)
        embedded = self.layer_norm(embedded)

        features = self.transformer(embedded)

        # دمج التمثيل العام للمحادثة مع تمثيل آخر رمز/كلمة لضمان تغير التقييم مع كل كلمة جديدة
        mean_pooled = features.mean(dim=1)
        last_token_feat = features[:, -1, :]
        combined_feat = torch.cat([mean_pooled, last_token_feat], dim=1)

        human_prob = self.classifier(combined_feat)

        turn_tensor = torch.full(
            (combined_feat.shape[0], 1),
            float(turn_ratio),
            dtype=combined_feat.dtype,
            device=combined_feat.device,
        )
        stop_input = torch.cat([combined_feat, turn_tensor], dim=1)
        stop_prob = self.stop_head(stop_input)

        return human_prob, stop_prob
