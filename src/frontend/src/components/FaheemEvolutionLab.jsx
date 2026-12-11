import React, { useState, useEffect, useRef } from "react";
import FaheemAvatar from "./FaheemAvatar";

const API_BASE_URL = (import.meta.env.VITE_API_URL || "/api").replace(
  /\/+$/,
  ""
);
const EVOLUTION_API_BASE = import.meta.env.VITE_AI_ENGINE_URL
  ? `${import.meta.env.VITE_AI_ENGINE_URL.replace(/\/+$/, "")}/api/v1`
  : `${API_BASE_URL}/evolution`;

/**
 * شخصية المُخمّن (Detector Mascot) مرسومة بنفس الستايل الرسومي لفهيم:
 * خطوط خارجية عريضة، شماغ وعقال، شاشة وجه رقمية، وعدسة فحص ذكية (Monocle)
 */
const DetectorAvatar = ({ size = "sm" }) => {
  const dims =
    size === "xxs"
      ? "w-7 h-7 border"
      : size === "xs"
      ? "w-10 h-10 border-2"
      : "w-12 h-12 border-2";
  return (
    <div
      className={`${dims} shrink-0 rounded-full overflow-hidden border-purple-700 dark:border-purple-400 shadow-md bg-white flex items-center justify-center`}
      title="Detector Model / النموذج الكاشف (المُخمّن)"
    >
      <svg
        viewBox="0 0 120 128"
        className="w-[93%] h-[93%]"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          d="M24 38 C24 17 40 8 60 8 C80 8 96 17 96 38 L105 90 C106 96 103 101 98 104 L66 121 C62 123 58 123 54 121 L22 104 C17 101 14 96 15 90 Z"
          fill="#FFFFFF"
          stroke="#3B1D5E"
          strokeWidth="7"
          strokeLinejoin="round"
        />
        <path
          d="M21 49 C12 49 10 56 10 64 C10 72 12 79 21 79"
          fill="#FFFFFF"
          stroke="#3B1D5E"
          strokeWidth="7"
          strokeLinecap="round"
        />
        <path
          d="M99 49 C108 49 110 56 110 64 C110 72 108 79 99 79"
          fill="#FFFFFF"
          stroke="#3B1D5E"
          strokeWidth="7"
          strokeLinecap="round"
        />
        <line
          x1="20"
          y1="26"
          x2="100"
          y2="26"
          stroke="#3B1D5E"
          strokeWidth="7"
          strokeLinecap="round"
        />
        <line
          x1="18"
          y1="35"
          x2="102"
          y2="35"
          stroke="#3B1D5E"
          strokeWidth="7"
          strokeLinecap="round"
        />
        <rect
          x="23"
          y="38"
          width="74"
          height="58"
          rx="18"
          fill="#FFFFFF"
          stroke="#3B1D5E"
          strokeWidth="7"
        />
        <rect x="31" y="45" width="58" height="44" rx="12" fill="#3B1D5E" />
        <rect x="43" y="55" width="8" height="14" rx="4" fill="#C084FC" />
        <circle
          cx="73"
          cy="62"
          r="9"
          fill="#1E1035"
          stroke="#38BDF8"
          strokeWidth="3.5"
        />
        <circle cx="73" cy="62" r="3.5" fill="#38BDF8" />
        <line
          x1="81"
          y1="66"
          x2="89"
          y2="72"
          stroke="#38BDF8"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <path
          d="M49 77 Q60 83 72 75"
          stroke="#C084FC"
          strokeWidth="5"
          strokeLinecap="round"
          fill="none"
        />
        <path
          d="M45 96 L82 114 M75 96 L56 107"
          stroke="#3B1D5E"
          strokeWidth="6.5"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
};

/**
 * أفاتار رسومي للإنسان متناسق مع هوية المختبر
 */
const HumanAvatar = ({ size = "xs" }) => {
  const dims = size === "xs" ? "w-10 h-10 border-2" : "w-12 h-12 border-2";
  return (
    <div
      className={`${dims} shrink-0 rounded-full overflow-hidden border-sky-700 dark:border-sky-400 shadow-md bg-white flex items-center justify-center`}
      title="Human / الإنسان"
    >
      <svg
        viewBox="0 0 120 128"
        className="w-[93%] h-[93%]"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <circle
          cx="60"
          cy="64"
          r="52"
          fill="#F0F9FF"
          stroke="#0369A1"
          strokeWidth="7"
        />
        <circle cx="60" cy="46" r="18" fill="#0369A1" />
        <path
          d="M28 104 C28 84 42 74 60 74 C78 74 92 84 92 104"
          fill="#0369A1"
        />
      </svg>
    </div>
  );
};

/**
 * رسم بياني لحظي مصغّر لتطور الـ ELO (فهيم ضد المُخمّن) ودقة النافذة المتحركة (60% ⇄ 55%)
 */
const LiveMetricsChart = ({ history = [], isDark, isEn }) => {
  const points =
    history.length > 0
      ? [
          {
            round: 0,
            writer_elo: 1000,
            detector_elo: 1000,
            window_accuracy: 50,
            checkpoint_saved: false,
          },
          ...history,
        ]
      : [
          {
            round: 0,
            writer_elo: 1000,
            detector_elo: 1000,
            window_accuracy: 50,
            checkpoint_saved: false,
          },
        ];

  const width = 272;
  const eloH = 74;
  const accH = 62;
  const padX = 10;
  const padY = 8;

  const allElos = points.flatMap((p) => [p.writer_elo, p.detector_elo]);
  const minElo = Math.min(960, ...allElos) - 10;
  const maxElo = Math.max(1040, ...allElos) + 10;
  const eloRange = Math.max(1, maxElo - minElo);

  const getX = (idx) => {
    if (points.length === 1) return width / 2;
    return padX + (idx / (points.length - 1)) * (width - padX * 2);
  };
  const getEloY = (val) =>
    eloH - padY - ((val - minElo) / eloRange) * (eloH - padY * 2);
  const getAccY = (val) =>
    accH - padY - (Math.max(0, Math.min(100, val)) / 100) * (accH - padY * 2);

  const writerPath = points
    .map((p, i) => `${i === 0 ? "M" : "L"} ${getX(i).toFixed(1)} ${getEloY(p.writer_elo).toFixed(1)}`)
    .join(" ");
  const detectorPath = points
    .map((p, i) => `${i === 0 ? "M" : "L"} ${getX(i).toFixed(1)} ${getEloY(p.detector_elo).toFixed(1)}`)
    .join(" ");
  const accPath = points
    .map((p, i) => `${i === 0 ? "M" : "L"} ${getX(i).toFixed(1)} ${getAccY(p.window_accuracy).toFixed(1)}`)
    .join(" ");

  return (
    <div
      className={`p-3 border-b space-y-2.5 ${
        isDark
          ? "border-gray-800 bg-gray-900/90"
          : "border-gray-200 bg-gray-50/70"
      }`}
    >
      <div className="flex items-center justify-between text-[11px] font-bold">
        <span className={isDark ? "text-gray-200" : "text-gray-700"}>
          {isEn ? "📈 Live ELO & 60%⇄55% Chart" : "📈 منحنى الـ ELO والدقة الحي (60% ⇄ 55%)"}
        </span>
        <span className="text-[10px] opacity-65">
          {isEn ? `${history.length} rounds` : `${history.length} جولات`}
        </span>
      </div>

      {/* ELO Dual Curve */}
      <div
        className={`rounded-xl p-2 border ${
          isDark ? "bg-gray-950/70 border-gray-800" : "bg-white border-gray-200"
        }`}
      >
        <div className="flex items-center justify-between text-[10px] mb-1">
          <div className="flex items-center gap-2">
            <span className="flex items-center gap-1 font-bold text-[#007C5A] dark:text-emerald-400">
              <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block" />
              {isEn ? "Faheem" : "فهيم"}
            </span>
            <span className="flex items-center gap-1 font-bold text-purple-600 dark:text-purple-400">
              <span className="w-2 h-2 rounded-full bg-purple-500 inline-block" />
              {isEn ? "Detector" : "المُخمّن"}
            </span>
          </div>
          <span className="opacity-60 font-mono" dir="ltr">
            ELO
          </span>
        </div>
        <svg viewBox={`0 0 ${width} ${eloH}`} className="w-full h-[74px] overflow-visible">
          {/* 1000 Baseline */}
          <line
            x1={padX}
            y1={getEloY(1000)}
            x2={width - padX}
            y2={getEloY(1000)}
            stroke={isDark ? "#374151" : "#E5E7EB"}
            strokeDasharray="3 3"
            strokeWidth="1"
          />
          {points.length > 1 && (
            <>
              <path d={writerPath} fill="none" stroke="#10B981" strokeWidth="2.2" strokeLinecap="round" />
              <path d={detectorPath} fill="none" stroke="#9333EA" strokeWidth="2.2" strokeLinecap="round" />
            </>
          )}
          {points.map((p, i) => (
            <g key={i}>
              <circle cx={getX(i)} cy={getEloY(p.writer_elo)} r={p.checkpoint_saved ? 4 : 2.5} fill="#10B981" />
              <circle cx={getX(i)} cy={getEloY(p.detector_elo)} r={p.checkpoint_saved ? 4 : 2.5} fill="#9333EA" />
            </g>
          ))}
        </svg>
      </div>

      {/* Accuracy Curve (60% vs 55% Targets) */}
      <div
        className={`rounded-xl p-2 border ${
          isDark ? "bg-gray-950/70 border-gray-800" : "bg-white border-gray-200"
        }`}
      >
        <div className="flex items-center justify-between text-[10px] mb-1">
          <span className="font-bold text-sky-600 dark:text-sky-400">
            {isEn ? "Window Accuracy (%)" : "دقة المُخمّن (%)"}
          </span>
          <span className="opacity-70 font-mono" dir="ltr">
            60% ⇄ 55%
          </span>
        </div>
        <svg viewBox={`0 0 ${width} ${accH}`} className="w-full h-[62px] overflow-visible">
          {/* 60% Target Line */}
          <line
            x1={padX}
            y1={getAccY(60)}
            x2={width - padX}
            y2={getAccY(60)}
            stroke="#9333EA"
            strokeOpacity="0.45"
            strokeDasharray="3 3"
            strokeWidth="1"
          />
          {/* 55% Target Line */}
          <line
            x1={padX}
            y1={getAccY(55)}
            x2={width - padX}
            y2={getAccY(55)}
            stroke="#10B981"
            strokeOpacity="0.45"
            strokeDasharray="3 3"
            strokeWidth="1"
          />
          {points.length > 1 && (
            <path d={accPath} fill="none" stroke="#0EA5E9" strokeWidth="2.2" strokeLinecap="round" />
          )}
          {points.map((p, i) => (
            <circle
              key={i}
              cx={getX(i)}
              cy={getAccY(p.window_accuracy)}
              r={p.checkpoint_saved ? 4.5 : 2.5}
              fill={p.checkpoint_saved ? "#F59E0B" : "#0EA5E9"}
            />
          ))}
        </svg>
      </div>
    </div>
  );
};

const CONVERSATION_MEMORY_KEY = "faheem_dialogue_memory_v1";

const DEFAULT_CONVERSATION_MEMORY = [
  [
    { role: "human", text: "هلا" },
    { role: "generator", text: "هلا بيك" },
    { role: "human", text: "أخبارك؟" },
  ],
];

const loadConversationMemory = () => {
  try {
    const raw = localStorage.getItem(CONVERSATION_MEMORY_KEY);
    if (!raw) return DEFAULT_CONVERSATION_MEMORY;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    return DEFAULT_CONVERSATION_MEMORY;
  } catch (err) {
    console.error("Failed to load conversation memory", err);
    return DEFAULT_CONVERSATION_MEMORY;
  }
};

/**
 * البحث عن رد إنساني سابق مطابق بنسبة 100% لسياق المحادثة الحالي.
 * إذا كان هذا أول دور للإنسان، يبدأ بـ "هلا" كما طلب المستخدم.
 */
const findAutoReplyForHistory = (currentMsgs, memory) => {
  // إذا كان هذا أول دور في المحادثة للإنسان (لا توجد رسائل سابقة) -> يكتب تلقائياً "هلا"
  if (!currentMsgs || currentMsgs.length === 0) {
    return "هلا";
  }

  const currLen = currentMsgs.length;
  // البحث في المحفوظات عن محادثة تطابقت فيها أول currLen رسائل بالضبط ويكون الدور التالي للإنسان
  for (const conv of memory) {
    if (conv.length > currLen && conv[currLen].role === "human") {
      let isMatch = true;
      for (let i = 0; i < currLen; i++) {
        const currRole = currentMsgs[i].isSender ? "human" : "generator";
        const currText = (currentMsgs[i].content || "").trim();
        const pastRole = conv[i].role;
        const pastText = (conv[i].text || "").trim();
        if (currRole !== pastRole || currText !== pastText) {
          isMatch = false;
          break;
        }
      }
      if (isMatch && conv[currLen].text && conv[currLen].text.trim()) {
        return conv[currLen].text.trim();
      }
    }
  }

  return null;
};

const FaheemEvolutionLab = ({
  onBack,
  onChangeMode,
  isDark = false,
  toggleDarkMode,
  lang = "ar",
  toggleLang,
}) => {
  const isEn = lang === "en";

  const [roundKey, setRoundKey] = useState(1);
  const [messages, setMessages] = useState([]);
  const [currentTurn, setCurrentTurn] = useState(() =>
    Math.random() > 0.5 ? "human" : "generator"
  );
  const [isTyping, setIsTyping] = useState(false);
  const [roundEnded, setRoundEnded] = useState(false);
  const [roundResult, setRoundResult] = useState(null);
  const [useContextCopy, setUseContextCopy] = useState(true);
  const [autoNextRound, setAutoNextRound] = useState(false);
  const [autoHumanReply, setAutoHumanReply] = useState(() => {
    try {
      const saved = localStorage.getItem("faheem_auto_human_reply");
      return saved === "true";
    } catch {
      return false;
    }
  });
  const [conversationMemory, setConversationMemory] = useState(
    loadConversationMemory
  );

  const [generatorInfo, setGeneratorInfo] = useState(null);
  const [guesserInfo, setGuesserInfo] = useState(null);
  const [trainingStatus, setTrainingStatus] = useState({
    generation: 1,
    training_phase: "detector",
    active_model: "detector",
    frozen_model: "writer",
    sliding_window_accuracy: 0,
    window_rounds: 0,
    window_size: 10,
    target_accuracy: 75,
    writer_elo: 1000,
    detector_elo: 1000,
    total_completed_rounds: 0,
    detector_checkpoints: [],
    writer_checkpoints: [],
    max_turns: 8,
    last_distillation: null,
  });

  const [distilling, setDistilling] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [showResetModal, setShowResetModal] = useState(false);
  const [resetPassword, setResetPassword] = useState("");
  const [resetError, setResetError] = useState("");
  const [actionLogs, setActionLogs] = useState([]);
  const [inputValue, setInputValue] = useState("");

  const messagesEndRef = useRef(null);
  const actionLogsEndRef = useRef(null);
  const inputRef = useRef(null);
  const lastStartedRoundRef = useRef(0);
  const useContextCopyRef = useRef(true);

  useEffect(() => {
    useContextCopyRef.current = useContextCopy;
  }, [useContextCopy]);

  const autoHumanReplyRef = useRef(autoHumanReply);
  useEffect(() => {
    autoHumanReplyRef.current = autoHumanReply;
  }, [autoHumanReply]);

  const conversationMemoryRef = useRef(conversationMemory);
  useEffect(() => {
    conversationMemoryRef.current = conversationMemory;
  }, [conversationMemory]);

  const currentTurnRef = useRef(currentTurn);
  useEffect(() => {
    currentTurnRef.current = currentTurn;
  }, [currentTurn]);

  const roundEndedRef = useRef(roundEnded);
  useEffect(() => {
    roundEndedRef.current = roundEnded;
  }, [roundEnded]);

  const isTypingRef = useRef(isTyping);
  useEffect(() => {
    isTypingRef.current = isTyping;
  }, [isTyping]);

  const messagesRef = useRef(messages);
  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  const autoReplyTimerRef = useRef(null);
  const autoReplyExecutingRef = useRef(false);

  // Blind role names per round
  const [roles, setRoles] = useState(() => {
    const humanRole = Math.random() > 0.5 ? "USER1" : "USER2";
    return {
      human: humanRole,
      generator: humanRole === "USER1" ? "USER2" : "USER1",
    };
  });
  const rolesRef = useRef(roles);
  useEffect(() => {
    rolesRef.current = roles;
  }, [roles]);

  const addLog = (msgAr, msgEn) => {
    setActionLogs((prev) => [
      ...prev,
      {
        id: `${Date.now()}-${Math.random()}`,
        time: new Date().toLocaleTimeString(isEn ? "en-US" : "ar-SA", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        }),
        msgAr,
        msgEn: msgEn || msgAr,
      },
    ]);
  };

  useEffect(() => {
    actionLogsEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [actionLogs]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isTyping, roundEnded]);

  // Fetch initial telemetry & training curriculum status
  useEffect(() => {
    const fetchAll = async () => {
      try {
        const [resGen, resGuess, resTrain] = await Promise.all([
          fetch(`${EVOLUTION_API_BASE}/model/info`),
          fetch(`${EVOLUTION_API_BASE}/model/guesser/info`),
          fetch(`${EVOLUTION_API_BASE}/training/status`),
        ]);
        if (resGen.ok) {
          const dataGen = await resGen.json();
          setGeneratorInfo(dataGen.info);
        }
        if (resGuess.ok) {
          const dataGuess = await resGuess.json();
          setGuesserInfo(dataGuess.info);
        }
        if (resTrain.ok) {
          const dataTrain = await resTrain.json();
          if (dataTrain.training) setTrainingStatus(dataTrain.training);
        }
      } catch (err) {
        addLog(
          "تعذر الاتصال بمحرك مختبر فهيم التطوري حالياً. تأكد من تشغيل خدمة الذكاء الاصطناعي.",
          "Failed to connect to the Faheem Evolution Lab engine. Please ensure the AI Engine service is running."
        );
        console.error("Failed to fetch model info", err);
      }
    };
    fetchAll();
  }, []);

  /**
   * فحص الرسالة الأخيرة من قِبل المُخمّن بشكل تسلسلي صارم.
   * يرجع true إذا قرر المُخمّن إنهاء المحادثة الآن، و false إذا قرر الاستمرار.
   */
  const evaluateConversationWithDetector = async (
    currentMessages,
    latestMessage
  ) => {
    try {
      const activeRoles = rolesRef.current;
      const history = currentMessages.map((m) => ({
        sender: m.isSender ? activeRoles.human : activeRoles.generator,
        content: m.content,
        actual_sender: m.isSender ? "human" : "generator",
      }));

      const actualSender = latestMessage.isSender ? "human" : "generator";

      const res = await fetch(`${EVOLUTION_API_BASE}/chat/guess`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          history,
          actual_sender: actualSender,
          turn_count: currentMessages.length,
        }),
      });

      if (!res.ok) return false;
      const data = await res.json();
      const humanPct = data.human_pct;
      const robotPct = data.robot_pct ?? 100 - humanPct;
      const shouldTerminate = Boolean(data.should_terminate);

      if (data.training_status) {
        setTrainingStatus(data.training_status);
      }

      if (data.newly_learned_words?.length > 0) {
        addLog(
          `📖 أضيفت كلمات جديدة تلقائياً للقاموس الديناميكي: ${data.newly_learned_words.join(
            "، "
          )}.`,
          `📖 Auto-added new words to dynamic vocabulary: ${data.newly_learned_words.join(
            ", "
          )}.`
        );
      }

      const messageIdToUpdate = latestMessage.id;
      setMessages((prev) =>
        prev.map((msg) =>
          msg.id === messageIdToUpdate
            ? {
                ...msg,
                guesserEvaluation: {
                  humanPct,
                  robotPct,
                  leaning: data.leaning,
                  shouldTerminate,
                  terminationReason: data.termination_reason,
                  turnCount: data.turn_count,
                  maxTurns: data.max_turns,
                },
              }
            : msg
        )
      );

      if (shouldTerminate) {
        setRoundEnded(true);
        setRoundResult(data.round_result || null);
        const rr = data.round_result;
        const verdictTextAr =
          data.leaning === "human"
            ? `إنسان (${humanPct}%)`
            : `روبوت (${robotPct}%)`;
        const verdictTextEn =
          data.leaning === "human"
            ? `Human (${humanPct}%)`
            : `Robot (${robotPct}%)`;

        const grpoNoteAr = rr?.grpo_summary
          ? ` | GRPO (أفضل مرشح: ${rr.grpo_summary.best_score_pct}% vs أسوأ: ${rr.grpo_summary.worst_score_pct}%)`
          : "";
        const grpoNoteEn = rr?.grpo_summary
          ? ` | GRPO (best: ${rr.grpo_summary.best_score_pct}% vs worst: ${rr.grpo_summary.worst_score_pct}%)`
          : "";

        addLog(
          `🛑 المُخمّن قرر إنهاء المحادثة (الدور ${data.turn_count}/${
            data.max_turns
          })! الحكم النهائي: ${verdictTextAr} ← ${
            rr?.detector_won ? "فاز المُخمّن ✅" : "فهيم خدع المُخمّن 🎭"
          } | تدريب ${
            rr?.trained_model === "detector" ? "المُخمّن" : "فهيم"
          } (Loss: ${rr?.training_loss ?? 0})${grpoNoteAr}.`,
          `🛑 Detector ended round (Turn ${data.turn_count}/${
            data.max_turns
          })! Final Verdict: ${verdictTextEn} → ${
            rr?.detector_won ? "Detector Won ✅" : "Faheem Fooled Detector 🎭"
          } | Trained ${rr?.trained_model} (Loss: ${
            rr?.training_loss ?? 0
          })${grpoNoteEn}.`
        );

        if (rr?.transition?.event === "checkpoint_created") {
          const cp = rr.transition.checkpoint;
          addLog(
            `💾 تم حفظ نقطة حفظ جديدة (${cp.id}) وتبديل طور التدريب إلى: ${
              rr.transition.new_phase === "writer"
                ? "تدريب فهيم (المُخمّن مُجمّد ❄️)"
                : "تدريب المُخمّن (فهيم مُجمّد ❄️)"
            }!`,
            `💾 Saved new Checkpoint (${cp.id}) & switched training phase to: ${rr.transition.new_phase}!`
          );
        }
        return true;
      }

      addLog(
        `المُخمّن قيّم الرسالة: ${humanPct}% إنسان / ${robotPct}% روبوت — ⏳ قرر استمرار المحادثة (الدور ${data.turn_count}/${data.max_turns}).`,
        `Detector evaluated: ${humanPct}% Human / ${robotPct}% Robot — ⏳ Chose to continue conversation (Turn ${data.turn_count}/${data.max_turns}).`
      );
      return false;
    } catch (err) {
      console.error("Guesser error", err);
      return false;
    }
  };

  // Start each round (initial coin flip)
  useEffect(() => {
    if (lastStartedRoundRef.current === roundKey) return;
    lastStartedRoundRef.current = roundKey;

    addLog(
      `بدء الجولة #${roundKey}. القرعة اختارت: ${
        currentTurn === "generator" ? "فهيم (الكاتب)" : "الإنسان"
      } للبدء.`,
      `Round #${roundKey} started. Coin flip selected: ${
        currentTurn === "generator" ? "Faheem (Writer)" : "Human"
      } to start.`
    );

    if (currentTurn === "generator") {
      setIsTyping(true);

      const fetchFirstMessage = async () => {
        try {
          const response = await fetch(
            `${EVOLUTION_API_BASE}/chat/interact`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                message: "مرحباً",
                user_id: "human_evaluator_1",
                use_context_copy: useContextCopyRef.current,
                is_opening: true,
              }),
            }
          );

          if (!response.ok) throw new Error("HTTP error");
          const data = await response.json();

          setIsTyping(false);

          const openingMsg = {
            id: `${Date.now()}-${Math.random()}`,
            content: data.reply || "؟",
            isSender: false,
            copiedCount: data.copied_tokens_count || 0,
            timestamp: new Date().toLocaleTimeString(
              isEn ? "en-US" : "ar-SA",
              {
                hour: "2-digit",
                minute: "2-digit",
              }
            ),
          };
          const initialList = [openingMsg];
          setMessages(initialList);

          const ended = await evaluateConversationWithDetector(
            initialList,
            openingMsg
          );
          if (!ended) {
            recordCompletedConversation(initialList);
            setCurrentTurn("human");
          } else {
            recordCompletedConversation(initialList);
          }
        } catch (error) {
          console.error("Chat Error:", error);
          addLog(
            "حدث خطأ أثناء محاولة توليد الرسالة الافتتاحية.",
            "Error generating opening message from AI Engine."
          );
          setIsTyping(false);
          setMessages([
            {
              id: `${Date.now()}-${Math.random()}`,
              content: isEn
                ? "❌ Connection error with Faheem Evolution Lab AI Engine."
                : "❌ خطأ في الاتصال بمحرك مختبر فهيم التطوري.",
              isSender: false,
              isError: true,
              timestamp: new Date().toLocaleTimeString(
                isEn ? "en-US" : "ar-SA",
                {
                  hour: "2-digit",
                  minute: "2-digit",
                }
              ),
            },
          ]);
          setCurrentTurn("human");
        }
      };

      fetchFirstMessage();
    }
  }, [roundKey, currentTurn, isEn]);

  const handleStartNewRound = (preserveInput = false) => {
    const nextStarter = Math.random() > 0.5 ? "human" : "generator";
    const humanRole = Math.random() > 0.5 ? "USER1" : "USER2";
    const nextRoles = {
      human: humanRole,
      generator: humanRole === "USER1" ? "USER2" : "USER1",
    };
    rolesRef.current = nextRoles;
    setRoles(nextRoles);
    setMessages([]);
    setRoundEnded(false);
    setRoundResult(null);
    if (!preserveInput) {
      setInputValue("");
    }
    setCurrentTurn(nextStarter);
    setRoundKey((prev) => prev + 1);
    setTimeout(() => {
      inputRef.current?.focus();
    }, 0);
  };

  // وضع البدء التلقائي لجولة جديدة فور انتهاء المحادثة مع الحفاظ على تركيز مربع الكتابة
  useEffect(() => {
    if (!roundEnded || !autoNextRound) return;
    const timer = setTimeout(() => {
      handleStartNewRound(true);
    }, 1200);
    return () => clearTimeout(timer);
  }, [roundEnded, autoNextRound]);

  // إبقاء التركيز داخل مربع الكتابة تلقائياً في وضع الجولة التلقائية وعند عودة دور الإنسان
  useEffect(() => {
    if (autoNextRound || (currentTurn === "human" && !isTyping && !roundEnded)) {
      inputRef.current?.focus();
    }
  }, [autoNextRound, currentTurn, isTyping, roundEnded]);

  const openResetModal = () => {
    setResetPassword("");
    setResetError("");
    setShowResetModal(true);
  };

  const closeResetModal = () => {
    if (resetting) return;
    setShowResetModal(false);
    setResetPassword("");
    setResetError("");
  };

  const handleResetTraining = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (resetting) return;

    const trimmedPassword = resetPassword.trim();
    if (!trimmedPassword) {
      setResetError(
        isEn ? "Please enter the password." : "يرجى إدخال كلمة المرور."
      );
      return;
    }

    setResetting(true);
    setResetError("");
    try {
      const res = await fetch(`${EVOLUTION_API_BASE}/training/reset`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: trimmedPassword }),
      });

      if (res.status === 403 || res.status === 422) {
        setResetError(
          isEn ? "Incorrect password." : "كلمة المرور غير صحيحة."
        );
        return;
      }

      if (res.ok) {
        const data = await res.json();
        if (data.training) setTrainingStatus(data.training);

        const [resGen, resGuess] = await Promise.all([
          fetch(`${EVOLUTION_API_BASE}/model/info`),
          fetch(`${EVOLUTION_API_BASE}/model/guesser/info`),
        ]);
        if (resGen.ok) setGeneratorInfo((await resGen.json()).info);
        if (resGuess.ok) setGuesserInfo((await resGuess.json()).info);

        setShowResetModal(false);
        setResetPassword("");
        setResetError("");
        setActionLogs([]);
        addLog(
          "🔄 تمت إعادة تهيئة فهيم والمُخمّن وتصفير التدريب والـ ELO من الصفر تماماً.",
          "🔄 Reinitialized Faheem & Detector weights and reset training & ELO from scratch."
        );
        handleStartNewRound();
      } else {
        setResetError(
          isEn
            ? "Could not reset training right now. Please try again."
            : "تعذر إعادة تعيين التدريب حالياً. حاول مرة أخرى."
        );
      }
    } catch (err) {
      console.error("Reset error:", err);
      setResetError(
        isEn
          ? "Failed to connect to server."
          : "تعذر الاتصال بالخادم حالياً."
      );
      addLog("تعذر إعادة تعيين التدريب حالياً.", "Failed to reset training.");
    } finally {
      setResetting(false);
    }
  };

  const handleRunDistillation = async () => {
    if (distilling) return;
    setDistilling(true);
    addLog(
      "🧪 بدء تجربة تقطير المعرفة (وضع فهيم الكاتب مكان الإنسان لتدريب نموذج طالب أصغر وأسرع)...",
      "🧪 Starting Surrogate-Human Knowledge Distillation (placing trained Faheem in Human seat to train smaller Student Writer)..."
    );
    try {
      const res = await fetch(
        `${EVOLUTION_API_BASE}/training/distill-simulate`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ rounds: 5 }),
        }
      );
      if (res.ok) {
        const data = await res.json();
        if (data.training) setTrainingStatus(data.training);
        const d = data.distillation;
        addLog(
          `✅ اكتمل التقطير الذاتي (${d.rounds_executed} جولات): ضغط الحجم من ${d.teacher_size_mb} إلى ${d.student_size_mb} (${d.compression_ratio} أصغر) — متوسط إنسانية الطالب: ${d.avg_human_likeness_pct}%.`,
          `✅ Distillation complete (${d.rounds_executed} rounds): Compressed ${d.teacher_size_mb} → ${d.student_size_mb} (${d.compression_ratio} smaller) — Avg Student Human Score: ${d.avg_human_likeness_pct}%.`
        );
      }
    } catch (err) {
      console.error("Distillation error:", err);
      addLog(
        "تعذر تشغيل التقطير الذاتي حالياً.",
        "Failed to run distillation simulation."
      );
    } finally {
      setDistilling(false);
    }
  };

  const recordCompletedConversation = (msgsToRecord) => {
    if (!msgsToRecord || msgsToRecord.length < 2) return;
    const simplified = msgsToRecord.map((m) => ({
      role: m.isSender ? "human" : "generator",
      text: (m.content || "").trim(),
    }));

    setConversationMemory((prev) => {
      const alreadyExists = prev.some(
        (past) =>
          past.length === simplified.length &&
          past.every(
            (p, idx) =>
              p.role === simplified[idx].role && p.text === simplified[idx].text
          )
      );
      if (alreadyExists) return prev;

      const updated = [simplified, ...prev].slice(0, 500);
      try {
        localStorage.setItem(CONVERSATION_MEMORY_KEY, JSON.stringify(updated));
      } catch (err) {
        console.error("Failed to save memory", err);
      }
      return updated;
    });
  };

  /**
   * التسلسل الصارم:
   * 1. إرسال رسالة الإنسان
   * 2. فحص المُخمّن لرسالة الإنسان أولاً (إن قرر الإنهاء تتوقف المحادثة فوراً!)
   * 3. إذا قرر الاستمرار -> يولّد فهيم رده (مع خيار اقتباس كلمات المحادثة)
   * 4. فحص المُخمّن لرد فهيم
   */
  const executeHumanMessage = async (contentToSend) => {
    const content = (contentToSend || "").trim();
    if (!content || isTyping || currentTurn !== "human" || roundEnded) return;

    const newMessage = {
      id: `${Date.now()}-${Math.random()}`,
      content,
      isSender: true,
      timestamp: new Date().toLocaleTimeString(isEn ? "en-US" : "ar-SA", {
        hour: "2-digit",
        minute: "2-digit",
      }),
    };

    const messagesWithHuman = [...messages, newMessage];
    setInputValue("");
    setMessages(messagesWithHuman);
    setCurrentTurn("generator");
    addLog("الإنسان أرسل رسالة.", "Human sent a message.");

    // الخطوة 2: فحص المُخمّن لرسالة الإنسان أولاً قبل أن يرد فهيم
    const endedOnHumanTurn = await evaluateConversationWithDetector(
      messagesWithHuman,
      newMessage
    );
    if (endedOnHumanTurn) {
      recordCompletedConversation(messagesWithHuman);
      return;
    }

    // الخطوة 3: المُخمّن قرر الاستمرار -> الآن يرد فهيم مع تمرير كامل سجل المحادثة
    setIsTyping(true);
    try {
      const activeRoles = rolesRef.current;
      const writerHistory = messagesWithHuman.map((m) => ({
        sender: m.isSender ? activeRoles.human : activeRoles.generator,
        content: m.content,
        actual_sender: m.isSender ? "human" : "generator",
      }));

      const response = await fetch(`${EVOLUTION_API_BASE}/chat/interact`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: content,
          user_id: "human_evaluator_1",
          history: writerHistory,
          use_context_copy: useContextCopyRef.current,
          is_opening: false,
        }),
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      setIsTyping(false);

      const copyNoteAr =
        data.copied_tokens_count > 0
          ? ` (اقتبس ${data.copied_tokens_count} كلمات من كلام الإنسان)`
          : "";
      addLog(
        `فهيم أرسل الرد بنجاح${copyNoteAr}.`,
        `Faheem sent its reply${
          data.copied_tokens_count > 0
            ? ` (copied ${data.copied_tokens_count} context tokens)`
            : ""
        }.`
      );

      const faheemMsg = {
        id: `${Date.now()}-${Math.random()}`,
        content: data.reply || "؟",
        isSender: false,
        copiedCount: data.copied_tokens_count || 0,
        timestamp: new Date().toLocaleTimeString(isEn ? "en-US" : "ar-SA", {
          hour: "2-digit",
          minute: "2-digit",
        }),
      };

      const messagesWithFaheem = [...messagesWithHuman, faheemMsg];
      setMessages((prev) => [...prev, faheemMsg]);

      // الخطوة 4: فحص المُخمّن لرد فهيم
      const endedOnFaheemTurn = await evaluateConversationWithDetector(
        messagesWithFaheem,
        faheemMsg
      );
      if (endedOnFaheemTurn) {
        recordCompletedConversation(messagesWithFaheem);
      } else {
        recordCompletedConversation(messagesWithFaheem);
        setCurrentTurn("human");
      }
    } catch (error) {
      console.error("Chat Error:", error);
      addLog(
        "حدث خطأ أثناء اتصال فهيم بالخادم.",
        "Error communicating with Faheem server."
      );
      setIsTyping(false);
      setMessages((prev) => [
        ...prev,
        {
          id: `${Date.now()}-${Math.random()}`,
          content: isEn
            ? "❌ Connection error with AI Engine."
            : "❌ خطأ في الاتصال بمحرك الذكاء الاصطناعي.",
          isSender: false,
          isError: true,
          timestamp: new Date().toLocaleTimeString(isEn ? "en-US" : "ar-SA", {
            hour: "2-digit",
            minute: "2-digit",
          }),
        },
      ]);
      setCurrentTurn("human");
    }
  };

  const handleSendMessage = (e) => {
    if (e && e.preventDefault) e.preventDefault();
    const content = inputValue.trim();
    if (!content) return;
    executeHumanMessage(content);
  };

  // تأثير الرد التلقائي للإنسان عند تطابق سياق المحادثة مع محادثة سابقة أو عند بدء المحادثة بـ هلا
  useEffect(() => {
    if (autoReplyTimerRef.current) {
      clearTimeout(autoReplyTimerRef.current);
      autoReplyTimerRef.current = null;
    }

    if (!autoHumanReply) return;
    if (currentTurn !== "human" || isTyping || roundEnded) return;
    if (autoReplyExecutingRef.current) return;

    // إذا كان المستخدم يكتب يدوياً في مربع النص، نلغي الرد التلقائي لكي لا نقطعه
    if (inputValue.trim().length > 0) return;

    const matchedReply = findAutoReplyForHistory(messages, conversationMemory);
    if (!matchedReply) return;

    autoReplyTimerRef.current = setTimeout(async () => {
      autoReplyTimerRef.current = null;
      if (
        !autoHumanReplyRef.current ||
        currentTurnRef.current !== "human" ||
        roundEndedRef.current ||
        isTypingRef.current ||
        autoReplyExecutingRef.current
      ) {
        return;
      }

      autoReplyExecutingRef.current = true;
      try {
        const isOpening = messagesRef.current.length === 0;
        addLog(
          isOpening
            ? `🔁 رد تلقائي للإنسان: "${matchedReply}" (افتتاحية المحادثة).`
            : `🔁 رد تلقائي للإنسان: "${matchedReply}" (تطابق تام مع محادثة سابقة).`,
          isOpening
            ? `🔁 Auto-Reply: "${matchedReply}" (Human round opening).`
            : `🔁 Auto-Reply: "${matchedReply}" (Exact match with past conversation).`
        );
        await executeHumanMessage(matchedReply);
      } finally {
        autoReplyExecutingRef.current = false;
      }
    }, 600);

    return () => {
      if (autoReplyTimerRef.current) {
        clearTimeout(autoReplyTimerRef.current);
        autoReplyTimerRef.current = null;
      }
    };
  }, [
    currentTurn,
    messages,
    isTyping,
    roundEnded,
    autoHumanReply,
    conversationMemory,
  ]);

  const isDetectorTraining = trainingStatus.training_phase === "detector";

  return (
    <div
      dir={isEn ? "ltr" : "rtl"}
      className={`flex h-screen w-full font-sans overflow-hidden transition-colors duration-300 ${
        isDark ? "bg-gray-950 text-gray-100" : "bg-gray-50 text-gray-900"
      }`}
    >
      {/* Main Chat Column */}
      <div
        className={`flex flex-col flex-1 ${
          isEn ? "border-r" : "border-l"
        } relative z-0 overflow-hidden ${
          isDark ? "border-gray-800" : "border-gray-200"
        }`}
      >
        {/* Top Header */}
        <header
          className={`p-3.5 shadow-sm z-10 flex flex-col gap-2.5 border-b transition-colors duration-300 ${
            isDark ? "bg-gray-900 border-gray-800" : "bg-white border-gray-200"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 sm:gap-3">
              <button
                onClick={onBack}
                className={`flex items-center gap-1.5 text-sm font-bold px-3 py-1.5 rounded-xl border transition-colors ${
                  isDark
                    ? "bg-gray-800 border-gray-700 text-gray-200 hover:text-emerald-400"
                    : "bg-gray-50 border-gray-200 text-gray-600 hover:text-[#007C5A]"
                }`}
              >
                <span>{isEn ? "← Home" : "→ الرئيسية"}</span>
              </button>
              {onChangeMode && (
                <button
                  onClick={onChangeMode}
                  className={`flex items-center gap-1.5 text-sm font-bold px-3 py-1.5 rounded-xl border transition-colors ${
                    isDark
                      ? "bg-gray-800 border-gray-700 text-purple-300 hover:border-purple-500"
                      : "bg-purple-50 border-purple-200 text-purple-700 hover:bg-purple-100"
                  }`}
                >
                  <span>{isEn ? "Switch System" : "تغيير النظام"}</span>
                </button>
              )}
              <div>
                <h1
                  className={`text-base md:text-lg font-bold ${
                    isDark ? "text-white" : "text-gray-900"
                  }`}
                >
                  {isEn
                    ? "Faheem Evolution Lab (Adversarial RL Arena)"
                    : "مختبر فهيم التطوري (التعلم التنافسي)"}
                </h1>
                <p
                  className={`text-xs ${
                    isDark ? "text-gray-400" : "text-gray-500"
                  }`}
                >
                  {isEn
                    ? "Non-neutral % evaluation • Autonomous Detector termination • Alternating 60%⇄55% Checkpoints"
                    : "تقييم مئوي بدون حياد (ممنوع 50%) • إنهاء المحادثة بيد المُخمّن • تدريب متناوب 60% ⇄ 55%"}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* Auto Next Round Mode Toggle */}
              <button
                type="button"
                onClick={() => setAutoNextRound((prev) => !prev)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border shadow-sm transition-all flex items-center gap-1.5 ${
                  autoNextRound
                    ? isDark
                      ? "bg-amber-950/60 text-amber-300 border-amber-500"
                      : "bg-amber-50 text-amber-800 border-amber-300"
                    : isDark
                    ? "bg-gray-800 text-gray-400 border-gray-700"
                    : "bg-gray-100 text-gray-500 border-gray-200"
                }`}
                title={
                  isEn
                    ? "Automatically start a new conversation immediately after a round ends"
                    : "بدء محادثة جديدة تلقائياً على طول فور انتهاء الجولة الحالية"
                }
              >
                <span>⚡</span>
                <span>
                  {isEn
                    ? `Auto Next: ${autoNextRound ? "ON" : "OFF"}`
                    : `جولة تلقائية: ${autoNextRound ? "مفعّل" : "متوقف"}`}
                </span>
              </button>

              {/* Auto Human Reply Match Mode Toggle */}
              <button
                type="button"
                onClick={() => {
                  setAutoHumanReply((prev) => {
                    const next = !prev;
                    try {
                      localStorage.setItem(
                        "faheem_auto_human_reply",
                        String(next)
                      );
                    } catch {
                      // ignore storage errors
                    }
                    return next;
                  });
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border shadow-sm transition-all flex items-center gap-1.5 ${
                  autoHumanReply
                    ? isDark
                      ? "bg-sky-950/60 text-sky-300 border-sky-500 shadow-sky-900/20"
                      : "bg-sky-50 text-sky-800 border-sky-300 shadow-sky-100"
                    : isDark
                    ? "bg-gray-800 text-gray-400 border-gray-700"
                    : "bg-gray-100 text-gray-500 border-gray-200"
                }`}
                title={
                  isEn
                    ? "Auto-Reply: Automatically starts with 'هلا' when it's your turn, or replays your exact matching past response"
                    : "الرد التلقائي: يبدأ بـ 'هلا' تلقائياً إذا كان دورك، أو يرد بنفس كلامك السابق إذا تطابقت المحادثة بدقة"
                }
              >
                <span>🔁</span>
                <span>
                  {isEn
                    ? `Auto Reply: ${autoHumanReply ? "ON" : "OFF"}`
                    : `رد تلقائي: ${autoHumanReply ? "مفعّل" : "متوقف"}`}
                </span>
              </button>

              {/* Global Human Word Frequency Prior Toggle */}
              <button
                type="button"
                onClick={() => setUseContextCopy((prev) => !prev)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border shadow-sm transition-all flex items-center gap-1.5 ${
                  useContextCopy
                    ? isDark
                      ? "bg-emerald-950/60 text-emerald-300 border-emerald-600"
                      : "bg-emerald-50 text-[#007C5A] border-emerald-300"
                    : isDark
                    ? "bg-gray-800 text-gray-400 border-gray-700"
                    : "bg-gray-100 text-gray-500 border-gray-200"
                }`}
                title={
                  isEn
                    ? "Let Faheem see global human word frequencies across all conversations to compose human-like sentences"
                    : "إظهار إحصائيات تكرار كلمات البشر عبر جميع المحادثات لفهيم ليسهل عليه تركيب جمل تشتت المُخمّن"
                }
              >
                <span>📚</span>
                <span>
                  {isEn
                    ? `Human Lexicon: ${useContextCopy ? "ON" : "OFF"}`
                    : `معجم تكرار البشر: ${useContextCopy ? "مفعّل" : "متوقف"}`}
                </span>
              </button>

              <button
                type="button"
                onClick={openResetModal}
                disabled={resetting}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border shadow-sm transition-all flex items-center gap-1.5 ${
                  isDark
                    ? "bg-red-950/50 text-red-300 border-red-800 hover:bg-red-900/50"
                    : "bg-red-50 text-red-700 border-red-200 hover:bg-red-100"
                } disabled:opacity-50`}
                title={
                  isEn
                    ? "Reinitialize both models & reset ELO and training from scratch"
                    : "إعادة تهيئة النماذج وتصفير التدريب والـ ELO من الصفر"
                }
              >
                <span>🔄</span>
                <span className="hidden sm:inline">
                  {resetting
                    ? isEn
                      ? "Resetting..."
                      : "جاري التصفير..."
                    : isEn
                    ? "Reset Training"
                    : "إعادة التدريب"}
                </span>
              </button>

              <button
                type="button"
                onClick={handleRunDistillation}
                disabled={distilling}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border shadow-sm transition-all flex items-center gap-1.5 ${
                  isDark
                    ? "bg-indigo-950/60 text-indigo-300 border-indigo-700 hover:bg-indigo-900/60"
                    : "bg-indigo-50 text-indigo-700 border-indigo-200 hover:bg-indigo-100"
                } disabled:opacity-50`}
                title={
                  isEn
                    ? "Place trained Writer in Human seat to distill a smaller Student Writer"
                    : "وضع فهيم الكاتب مكان الإنسان لتدريب نموذج طالب أصغر حجماً وأسرع تعلماً"
                }
              >
                <span>🧪</span>
                <span className="hidden sm:inline">
                  {distilling
                    ? isEn
                      ? "Distilling..."
                      : "جاري التقطير..."
                    : isEn
                    ? "Surrogate Distill"
                    : "تقطير بديل الإنسان"}
                </span>
              </button>

              {toggleLang && (
                <button
                  onClick={toggleLang}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border shadow-sm transition-all ${
                    isDark
                      ? "bg-gray-800 text-gray-200 border-gray-700 hover:bg-gray-700"
                      : "bg-white text-gray-700 border-gray-200 hover:bg-gray-50"
                  }`}
                >
                  {isEn ? "عربي" : "EN"}
                </button>
              )}

              {toggleDarkMode && (
                <button
                  onClick={toggleDarkMode}
                  className={`p-1.5 rounded-xl border shadow-sm transition-all flex items-center justify-center ${
                    isDark
                      ? "bg-gray-800 text-yellow-400 border-gray-700 hover:bg-gray-700"
                      : "bg-white text-gray-700 border-gray-200 hover:bg-gray-50"
                  }`}
                >
                  {isDark ? "☀️" : "🌙"}
                </button>
              )}
            </div>
          </div>

          {/* Model Cards Side-by-Side (No VS badge): Writer (Faheem) on RIGHT, Detector on LEFT */}
          {(generatorInfo || guesserInfo) && (
            <div
              dir="rtl"
              className="grid grid-cols-1 lg:grid-cols-2 gap-3 items-stretch"
            >
              {/* RIGHT CARD: Faheem (Writer Model) */}
              <div
                className={`p-3 rounded-2xl border-2 flex items-center gap-3 transition-all ${
                  !isDetectorTraining
                    ? isDark
                      ? "bg-emerald-950/35 border-emerald-500 shadow-emerald-900/20 shadow-md"
                      : "bg-emerald-50 border-emerald-500 shadow-sm"
                    : isDark
                    ? "bg-emerald-950/15 border-emerald-800/50 opacity-90"
                    : "bg-emerald-50/50 border-emerald-200"
                }`}
              >
                <FaheemAvatar
                  state={isTyping ? "thinking" : "idle"}
                  size="sm"
                />
                <div className="flex-1 min-w-0 text-right">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                    <div className="flex items-center gap-2">
                      <span className="font-extrabold text-sm text-[#007C5A] dark:text-emerald-400">
                        {isEn
                          ? "Faheem (Writer Model)"
                          : "فهيم (النموذج الكاتب)"}
                      </span>
                      <span
                        className={`whitespace-nowrap text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          !isDetectorTraining
                            ? "bg-orange-500/20 text-orange-700 dark:text-orange-300 border border-orange-400/40"
                            : "bg-sky-500/15 text-sky-700 dark:text-sky-300 border border-sky-400/30"
                        }`}
                      >
                        {!isDetectorTraining
                          ? isEn
                            ? "🔥 Training"
                            : "🔥 يتدرب الآن"
                          : isEn
                          ? "❄️ Frozen"
                          : "❄️ مُجمّد"}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span
                        dir="ltr"
                        className="whitespace-nowrap text-xs font-extrabold px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/30"
                      >
                        🏆 ELO: {trainingStatus.writer_elo}
                      </span>
                      <span
                        dir="ltr"
                        className="whitespace-nowrap text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/15 text-[#007C5A] dark:text-emerald-300"
                      >
                        Gen {trainingStatus.writer_generation ?? trainingStatus.generation}
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <div>
                      <span className="opacity-60">
                        {isEn ? "Arch: " : "المعمارية: "}
                      </span>
                      <span className="font-semibold text-teal-600 dark:text-teal-400">
                        {generatorInfo?.architecture}
                      </span>
                    </div>
                    <div dir="ltr">
                      <span className="font-semibold text-amber-600 dark:text-amber-400">
                        {generatorInfo?.size_mb} (
                        {generatorInfo?.parameters_count} Params)
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* LEFT CARD: Detector / Guesser Model */}
              <div
                className={`p-3 rounded-2xl border-2 flex flex-row-reverse items-center gap-3 transition-all ${
                  isDetectorTraining
                    ? isDark
                      ? "bg-purple-950/35 border-purple-500 shadow-purple-900/20 shadow-md"
                      : "bg-purple-50 border-purple-500 shadow-sm"
                    : isDark
                    ? "bg-purple-950/15 border-purple-800/50 opacity-90"
                    : "bg-purple-50/50 border-purple-200"
                }`}
              >
                <DetectorAvatar size="sm" />
                <div className="flex-1 min-w-0 text-left" dir="ltr">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="whitespace-nowrap text-[11px] font-semibold px-2 py-0.5 rounded-full bg-purple-500/15 text-purple-700 dark:text-purple-300">
                        Gen {trainingStatus.detector_generation ?? trainingStatus.generation}
                      </span>
                      <span className="whitespace-nowrap text-xs font-extrabold px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/30">
                        🏆 ELO: {trainingStatus.detector_elo}
                      </span>
                    </div>
                    <div className="flex items-center gap-2" dir="rtl">
                      <span className="font-extrabold text-sm text-purple-700 dark:text-purple-400">
                        {isEn
                          ? "Detector (Guesser Model)"
                          : "المُخمّن (النموذج الكاشف)"}
                      </span>
                      <span
                        className={`whitespace-nowrap text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          isDetectorTraining
                            ? "bg-orange-500/20 text-orange-700 dark:text-orange-300 border border-orange-400/40"
                            : "bg-sky-500/15 text-sky-700 dark:text-sky-300 border border-sky-400/30"
                        }`}
                      >
                        {isDetectorTraining
                          ? isEn
                            ? "🔥 Training"
                            : "🔥 يتدرب الآن"
                          : isEn
                          ? "❄️ Frozen"
                          : "❄️ مُجمّد"}
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <div>
                      <span className="font-semibold text-amber-600 dark:text-amber-400">
                        {guesserInfo?.size_mb} ({guesserInfo?.parameters_count}{" "}
                        Params)
                      </span>
                    </div>
                    <div dir="rtl">
                      <span className="opacity-60">
                        {isEn ? "Arch: " : "المعمارية: "}
                      </span>
                      <span className="font-semibold text-teal-600 dark:text-teal-400">
                        {guesserInfo?.architecture}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Alternating Curriculum & Checkpoints Progress Strip */}
          <div
            className={`px-3 py-2 rounded-xl border text-xs flex flex-wrap items-center justify-between gap-2 ${
              isDark
                ? "bg-gray-800/70 border-gray-700 text-gray-200"
                : "bg-gray-50 border-gray-200 text-gray-700"
            }`}
          >
            <div className="flex items-center gap-2 font-bold">
              <span>{isDetectorTraining ? "🎯" : "🎭"}</span>
              <span>
                {isDetectorTraining
                  ? isEn
                    ? `Active Training: Detector Model → Target ≥ 60% Accuracy (Faheem Frozen ❄️)`
                    : `الدور الحالي في التدريب: المُخمّن ← الهدف وصول الدقة لـ 60% لحفظ Checkpoint (فهيم مُجمّد ❄️)`
                  : isEn
                  ? `Active Training: Faheem (Writer) → Target ≤ 55% Detector Accuracy (Detector Frozen ❄️)`
                  : `الدور الحالي في التدريب: فهيم ← الهدف خفض دقة المُخمّن إلى 55% لحفظ Checkpoint (المُخمّن مُجمّد ❄️)`}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <span className="font-semibold">
                {isEn
                  ? `Window Accuracy: ${trainingStatus.sliding_window_accuracy}% (${trainingStatus.window_rounds}/${trainingStatus.window_size} rounds)`
                  : `دقة النافذة المتحركة: ${trainingStatus.sliding_window_accuracy}% (${trainingStatus.window_rounds}/${trainingStatus.window_size} جولات)`}
              </span>
              <span
                className={`px-2 py-0.5 rounded-full font-semibold ${
                  isDark
                    ? "bg-gray-700 text-emerald-300"
                    : "bg-white border border-gray-200 text-gray-700"
                }`}
              >
                💾 Checkpoints:{" "}
                {(trainingStatus.detector_checkpoints?.length || 0) +
                  (trainingStatus.writer_checkpoints?.length || 0)}
              </span>
              {typeof trainingStatus.active_vocab_size === "number" && (
                <span
                  className={`px-2.5 py-0.5 rounded-full font-semibold ${
                    isDark
                      ? "bg-sky-950/60 text-sky-300 border border-sky-800/60"
                      : "bg-sky-50 text-sky-800 border border-sky-200"
                  }`}
                >
                  📖{" "}
                  {isEn
                    ? `Dynamic Vocab: ${trainingStatus.active_vocab_size} (+${trainingStatus.learned_words_count || 0} words)`
                    : `القاموس الديناميكي: ${trainingStatus.active_vocab_size} (+${trainingStatus.learned_words_count || 0} كلمة مكتسبة)`}
                </span>
              )}
              {trainingStatus.last_distillation && (
                <span className="px-2 py-0.5 rounded-full font-semibold bg-indigo-500/15 text-indigo-600 dark:text-indigo-300">
                  🧪{" "}
                  {isEn
                    ? `Student: ${trainingStatus.last_distillation.student_size_mb} (${trainingStatus.last_distillation.compression_ratio} smaller)`
                    : `الطالب المُقطّر: ${trainingStatus.last_distillation.student_size_mb} (أصغر بـ ${trainingStatus.last_distillation.compression_ratio})`}
                </span>
              )}
              {trainingStatus.top_human_words?.length > 0 && (
                <span
                  className={`px-2.5 py-0.5 rounded-full font-semibold ${
                    isDark
                      ? "bg-emerald-950/60 text-emerald-300 border border-emerald-800/60"
                      : "bg-emerald-50 text-[#007C5A] border border-emerald-200"
                  }`}
                >
                  📚{" "}
                  {isEn ? "Top Human Words: " : "أكثر كلمات البشر: "}
                  {trainingStatus.top_human_words
                    .slice(0, 5)
                    .map((w) => `${w.word} (${w.count})`)
                    .join(" • ")}
                </span>
              )}
            </div>
          </div>
        </header>

        {/* Messages Area */}
        <div className="flex-1 overflow-y-auto p-4 md:p-6 lg:px-8 space-y-4">
          <div className="max-w-4xl mx-auto flex flex-col justify-end min-h-full">
            {messages.map((msg) => {
              const evalData = msg.guesserEvaluation;
              const humanPct = evalData?.humanPct;
              const robotPct = evalData?.robotPct;
              const guessedHuman = humanPct > 50;
              const isCorrect = msg.isSender === guessedHuman;

              return (
                <div
                  key={msg.id}
                  className={`flex items-start gap-3 w-full mt-4 animate-fade-in-up ${
                    msg.isSender ? "justify-start" : "justify-end"
                  }`}
                >
                  {msg.isSender && <HumanAvatar size="xs" />}

                  <div className="flex flex-col gap-1 max-w-[78%] w-fit">
                    {/* Sender Name + Copy Indicator */}
                    <div
                      className={`flex items-center gap-2 px-1 ${
                        msg.isSender ? "justify-start" : "justify-end"
                      }`}
                    >
                      <span
                        className={`text-xs font-bold ${
                          msg.isSender
                            ? "text-sky-600 dark:text-sky-400"
                            : "text-[#007C5A] dark:text-emerald-400"
                        }`}
                      >
                        {msg.isSender
                          ? isEn
                            ? "Human"
                            : "الإنسان"
                          : isEn
                          ? "Faheem"
                          : "فهيم"}
                      </span>
                      {!msg.isSender && msg.copiedCount > 0 && (
                        <span
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                            isDark
                              ? "bg-emerald-950/50 border-emerald-700 text-emerald-300"
                              : "bg-emerald-50 border-emerald-200 text-[#007C5A]"
                          }`}
                        >
                          {isEn
                            ? `📚 Used ${msg.copiedCount} human-freq words`
                            : `📚 استخدم ${msg.copiedCount} كلمات من معجم البشر`}
                        </span>
                      )}
                    </div>

                    <div
                      className={`px-4 py-3 rounded-2xl relative shadow-sm ${
                        msg.isSender
                          ? "bg-[#007C5A] text-white rounded-tr-none"
                          : isDark
                          ? "bg-gray-800 text-gray-100 rounded-tl-none border border-gray-700"
                          : "bg-white text-gray-900 rounded-tl-none border border-gray-200"
                      }`}
                    >
                      <p className="text-sm md:text-base leading-relaxed whitespace-pre-wrap">
                        {msg.content}
                      </p>
                      {msg.timestamp && (
                        <div
                          className={`text-[10px] opacity-80 mt-1 flex justify-end ${
                            msg.isSender ? "text-emerald-100" : "text-gray-400"
                          }`}
                        >
                          {msg.timestamp}
                        </div>
                      )}
                    </div>

                    {/* Non-Neutral Percentage Gauge (NO 50% allowed) + Detector Decision Pill */}
                    {evalData && (
                      <div
                        className={`flex flex-col px-3 py-2.5 rounded-xl mt-1 text-xs w-full shadow-sm border ${
                          evalData.shouldTerminate
                            ? isDark
                              ? "bg-purple-950/40 text-purple-100 border-purple-500"
                              : "bg-purple-50 text-purple-950 border-purple-400"
                            : msg.isSender
                            ? isDark
                              ? "bg-emerald-950/30 text-emerald-200 border-emerald-800/50"
                              : "bg-emerald-50 text-emerald-900 border-emerald-200"
                            : isDark
                            ? "bg-gray-800 text-gray-300 border-gray-700"
                            : "bg-gray-50 text-gray-700 border-gray-200"
                        }`}
                      >
                        <div className="flex justify-between items-center w-full mb-1.5 gap-4">
                          <span className="flex items-center gap-1.5 font-semibold text-[11px]">
                            <DetectorAvatar size="xxs" />
                            <span>
                              {isEn
                                ? "Detector Leaning"
                                : "تقييم المُخمّن (بدون حياد)"}
                            </span>
                          </span>
                          <span
                            className={`font-extrabold text-[11px] whitespace-nowrap ${
                              isCorrect
                                ? "text-green-600 dark:text-green-400"
                                : "text-red-600 dark:text-red-400"
                            }`}
                          >
                            {guessedHuman
                              ? isEn
                                ? `${humanPct}% Human`
                                : `${humanPct}% إنسان`
                              : isEn
                              ? `${robotPct}% Robot`
                              : `${robotPct}% روبوت`}
                          </span>
                        </div>

                        <div
                          className="relative h-2 w-full rounded-full overflow-hidden bg-gray-200 dark:bg-gray-700"
                          dir="ltr"
                        >
                          <div
                            className={`h-full transition-all duration-500 ${
                              isCorrect ? "bg-green-500" : "bg-red-500"
                            }`}
                            style={{ width: `${humanPct}%` }}
                          />
                          <div className="absolute top-0 bottom-0 left-1/2 w-0.5 bg-gray-900/60 dark:bg-white/70 -translate-x-1/2" />
                        </div>

                        <div
                          className="flex justify-between text-[9px] opacity-65 mt-1"
                          dir="ltr"
                        >
                          <span>
                            {isEn
                              ? `Robot (${robotPct}%)`
                              : `روبوت (${robotPct}%)`}
                          </span>
                          <span>≠ 50%</span>
                          <span>
                            {isEn
                              ? `Human (${humanPct}%)`
                              : `إنسان (${humanPct}%)`}
                          </span>
                        </div>

                        <div className="mt-2 pt-1.5 border-t border-gray-200/60 dark:border-gray-700/60 flex items-center justify-between text-[10px] font-bold">
                          {evalData.shouldTerminate ? (
                            <span className="text-purple-700 dark:text-purple-300">
                              {evalData.terminationReason === "max_turns"
                                ? isEn
                                  ? "⏱️ Max turns reached — Forced Final Verdict!"
                                  : "⏱️ بلوغ الحد الأقصى — إجبار الحسم النهائي!"
                                : isEn
                                ? "🛑 Detector chose to END conversation & judge!"
                                : "🛑 قرار المُخمّن: إنهاء المحادثة وإعلان الحكم!"}
                            </span>
                          ) : (
                            <span className="opacity-75">
                              {isEn
                                ? `⏳ Waiting for more evidence (Turn ${evalData.turnCount}/${evalData.maxTurns})`
                                : `⏳ يطلب استمرار المحادثة للتأكد (الدور ${evalData.turnCount}/${evalData.maxTurns})`}
                            </span>
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  {!msg.isSender && <FaheemAvatar state="idle" size="xs" />}
                </div>
              );
            })}

            {isTyping && !roundEnded && (
              <div className="flex items-center justify-end gap-3 mt-4">
                <div
                  className={`flex items-center gap-1.5 p-4 rounded-2xl rounded-tl-none border shadow-sm ${
                    isDark
                      ? "bg-gray-800 border-gray-700"
                      : "bg-white border-gray-200"
                  }`}
                >
                  <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"></span>
                  <span
                    className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"
                    style={{ animationDelay: "150ms" }}
                  ></span>
                  <span
                    className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"
                    style={{ animationDelay: "300ms" }}
                  ></span>
                </div>
                <FaheemAvatar state="thinking" size="xs" />
              </div>
            )}

            {/* Round Conclusion Banner */}
            {roundEnded && roundResult && (
              <div
                className={`mt-6 p-5 rounded-2xl border-2 shadow-lg animate-fade-in-up ${
                  roundResult.detector_won
                    ? isDark
                      ? "bg-purple-950/35 border-purple-500"
                      : "bg-purple-50 border-purple-400"
                    : isDark
                    ? "bg-emerald-950/35 border-emerald-500"
                    : "bg-emerald-50 border-emerald-500"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="space-y-1">
                    <h3 className="text-base md:text-lg font-extrabold flex items-center gap-2">
                      <span>{roundResult.detector_won ? "🕵️✅" : "🎭🏆"}</span>
                      <span>
                        {roundResult.detector_won
                          ? isEn
                            ? "Round Ended: Detector Won!"
                            : "انتهت الجولة: المُخمّن كشف الهوية بنجاح!"
                          : isEn
                          ? "Round Ended: Faheem Fooled the Detector!"
                          : "انتهت الجولة: فهيم نجح في خداع المُخمّن!"}
                      </span>
                    </h3>
                    <p className="text-xs md:text-sm opacity-85">
                      {isEn
                        ? `Final Judgment on Turn ${roundResult.turns_survived}/${
                            trainingStatus.max_turns
                          } • ELO Updated: Faheem (${
                            roundResult.elo.writer_delta >= 0 ? "+" : ""
                          }${roundResult.elo.writer_delta}) | Detector (${
                            roundResult.elo.detector_delta >= 0 ? "+" : ""
                          }${roundResult.elo.detector_delta}) • PyTorch Step Loss: ${
                            roundResult.training_loss
                          }`
                        : `الحكم النهائي عند الدور ${
                            roundResult.turns_survived
                          }/${trainingStatus.max_turns} • تحديث ELO: فهيم (${
                            roundResult.elo.writer_delta >= 0 ? "+" : ""
                          }${roundResult.elo.writer_delta}) | المُخمّن (${
                            roundResult.elo.detector_delta >= 0 ? "+" : ""
                          }${roundResult.elo.detector_delta}) • تم تحديث أوزان ${
                            roundResult.trained_model === "detector"
                              ? "المُخمّن"
                              : "فهيم"
                          } (Loss: ${roundResult.training_loss})`}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    {autoNextRound && (
                      <span className="text-xs font-bold px-3 py-1.5 rounded-xl bg-amber-500/20 text-amber-700 dark:text-amber-300 animate-pulse">
                        {isEn
                          ? "⚡ Starting next round..."
                          : "⚡ جاري بدء جولة جديدة تلقائياً..."}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => handleStartNewRound(false)}
                      className="px-5 py-2.5 bg-[#007C5A] hover:bg-[#006c4f] text-white rounded-xl font-bold text-sm shadow-md transition-all transform hover:scale-105"
                    >
                      {isEn ? "🔄 Start New Round" : "🔄 بدء جولة جديدة"}
                    </button>
                  </div>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} className="h-4" />
          </div>
        </div>

        {/* Input Area */}
        <div
          className={`p-4 border-t transition-colors duration-300 ${
            isDark ? "bg-gray-900 border-gray-800" : "bg-white border-gray-200"
          }`}
        >
          {/* Quick Emoji Bar */}
          <div className="flex items-center gap-1.5 mb-2.5 max-w-4xl mx-auto overflow-x-auto pb-0.5">
            <span className="text-[11px] font-semibold opacity-60 shrink-0">
              {isEn ? "Quick Emojis:" : "إيموجيات سريعة:"}
            </span>
            {["😂", "❤️", "👍", "🇸🇦", "🔥", "🫡", "👋", "🤣", "✨", "☕"].map((em) => (
              <button
                key={em}
                type="button"
                onClick={() => setInputValue((prev) => (prev ? `${prev} ${em}` : em))}
                className={`text-sm px-2 py-0.5 rounded-lg border transition-transform hover:scale-110 active:scale-95 ${
                  isDark
                    ? "bg-gray-800 border-gray-700 hover:bg-gray-700 text-gray-200"
                    : "bg-gray-100 border-gray-200 hover:bg-gray-200 text-gray-800"
                }`}
                title={em}
              >
                {em}
              </button>
            ))}
          </div>

          <form
            onSubmit={handleSendMessage}
            className="flex items-center gap-2 max-w-4xl mx-auto"
          >
            <div className="relative flex-1">
              <input
                ref={inputRef}
                type="text"
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                disabled={
                  !autoNextRound &&
                  (isTyping || currentTurn !== "human" || roundEnded)
                }
                placeholder={
                  roundEnded
                    ? autoNextRound
                      ? isEn
                        ? "Starting next round... you can keep typing!"
                        : "جاري بدء الجولة التالية... يمكنك مواصلة الكتابة!"
                      : isEn
                      ? "Round finished — click 'Start New Round' above"
                      : "انتهت الجولة — اضغط على 'بدء جولة جديدة' بالأعلى"
                    : isTyping || currentTurn !== "human"
                    ? autoNextRound
                      ? isEn
                        ? "Faheem is replying... keep typing your next message"
                        : "فهيم يرد الآن... يمكنك تجهيز رسالتك التالية هنا"
                      : isEn
                      ? "Waiting for Faheem..."
                      : "انتظر رد فهيم..."
                    : autoHumanReply
                    ? isEn
                      ? "Auto-reply enabled (replays past match or starts with 'هلا')..."
                      : "الرد التلقائي مفعّل (يبدأ بـ 'هلا' أو يرد بما يطابق كلامك السابق)..."
                    : isEn
                    ? "Chat naturally with Faheem..."
                    : "تحدث مع فهيم بشكل طبيعي..."
                }
                className={`w-full border rounded-full px-6 py-3 focus:outline-none focus:ring-2 focus:ring-[#007C5A] transition-shadow disabled:opacity-50 ${
                  isDark
                    ? "bg-gray-800 text-gray-100 border-gray-700 placeholder-gray-500"
                    : "bg-gray-50 text-gray-900 border-gray-200"
                }`}
              />
            </div>
            <button
              type="submit"
              disabled={
                !inputValue.trim() ||
                isTyping ||
                currentTurn !== "human" ||
                roundEnded
              }
              className="bg-[#007C5A] hover:bg-[#006c4f] text-white rounded-full p-3.5 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex-shrink-0 shadow-md"
            >
              <svg
                className={`w-5 h-5 transform ${
                  isEn ? "rotate-90" : "-rotate-90"
                }`}
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8"
                />
              </svg>
            </button>
          </form>
        </div>
      </div>

      {/* Activity Log & Live Metrics Sidebar */}
      <aside
        className={`hidden md:flex w-80 flex-col shadow-lg z-10 shrink-0 ${
          isDark ? "bg-gray-900 border-gray-800" : "bg-white border-gray-200"
        }`}
      >
        {/* Live ELO & 60%⇄55% Accuracy Chart */}
        <LiveMetricsChart
          history={trainingStatus.round_history || []}
          isDark={isDark}
          isEn={isEn}
        />

        <div
          className={`p-3.5 border-b ${
            isDark
              ? "border-gray-800 bg-gray-900"
              : "border-gray-200 bg-gray-50"
          }`}
        >
          <h2
            className={`text-base font-bold flex items-center gap-2 ${
              isDark ? "text-gray-100" : "text-gray-800"
            }`}
          >
            <span>⚡</span>
            <span>
              {isEn
                ? "Activity Log (سجل الأحداث)"
                : "سجل الأحداث (Activity Log)"}
            </span>
          </h2>
        </div>
        <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-3">
          {actionLogs.length === 0 ? (
            <div className="text-sm text-gray-500 text-center mt-10">
              {isEn ? "No events recorded yet..." : "لا توجد أحداث بعد..."}
            </div>
          ) : (
            actionLogs.map((log) => (
              <div
                key={log.id}
                className={`text-sm border p-2.5 rounded-xl flex flex-col gap-1 shadow-sm ${
                  isDark
                    ? "bg-gray-800/80 border-gray-700 text-gray-300"
                    : "bg-gray-50 border-gray-100 text-gray-700"
                }`}
              >
                <span className="text-xs text-gray-400 font-mono" dir="ltr">
                  {log.time}
                </span>
                <span className="leading-relaxed">
                  {isEn ? log.msgEn : log.msgAr}
                </span>
              </div>
            ))
          )}
          <div ref={actionLogsEndRef} className="h-2" />
        </div>
      </aside>

      {/* Password Modal for Reset Training */}
      {showResetModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
          onClick={closeResetModal}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-md rounded-2xl border p-6 shadow-2xl space-y-5 ${
              isDark
                ? "bg-gray-900 border-gray-700 text-gray-100"
                : "bg-white border-gray-200 text-gray-900"
            }`}
          >
            <div className="space-y-1.5">
              <h3 className="text-lg font-extrabold flex items-center gap-2 text-red-600 dark:text-red-400">
                <span>🔒</span>
                <span>
                  {isEn
                    ? "Confirm Training Reset"
                    : "تأكيد إعادة التدريب"}
                </span>
              </h3>
              <p
                className={`text-sm leading-relaxed ${
                  isDark ? "text-gray-400" : "text-gray-600"
                }`}
              >
                {isEn
                  ? "Enter the password to reset Faheem & Detector weights, vocabulary, and ELO from scratch."
                  : "أدخل كلمة المرور لإعادة تهيئة أوزان فهيم والمُخمّن وتصفير التدريب والـ ELO من الصفر."}
              </p>
            </div>

            <form onSubmit={handleResetTraining} className="space-y-4">
              <div>
                <label
                  htmlFor="reset-training-password"
                  className={`block text-xs font-bold mb-1.5 ${
                    isDark ? "text-gray-300" : "text-gray-700"
                  }`}
                >
                  {isEn ? "Password" : "كلمة المرور"}
                </label>
                <input
                  id="reset-training-password"
                  type="password"
                  autoFocus
                  value={resetPassword}
                  onChange={(e) => {
                    setResetPassword(e.target.value);
                    if (resetError) setResetError("");
                  }}
                  placeholder={isEn ? "Enter password..." : "أدخل كلمة المرور..."}
                  className={`w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none transition-colors ${
                    isDark
                      ? "bg-gray-800 border-gray-700 text-white focus:border-red-500"
                      : "bg-gray-50 border-gray-300 text-gray-900 focus:border-red-500"
                  }`}
                />
                {resetError && (
                  <p
                    role="alert"
                    className="mt-2 text-xs font-bold text-red-600 dark:text-red-400"
                  >
                    {resetError}
                  </p>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={closeResetModal}
                  disabled={resetting}
                  className={`px-4 py-2 rounded-xl text-sm font-bold border transition-colors ${
                    isDark
                      ? "bg-gray-800 border-gray-700 text-gray-300 hover:bg-gray-700"
                      : "bg-gray-100 border-gray-200 text-gray-700 hover:bg-gray-200"
                  }`}
                >
                  {isEn ? "Cancel" : "إلغاء"}
                </button>
                <button
                  type="submit"
                  disabled={resetting}
                  className="px-4 py-2 rounded-xl text-sm font-bold bg-red-600 hover:bg-red-700 text-white shadow-sm transition-colors disabled:opacity-50"
                >
                  {resetting
                    ? isEn
                      ? "Resetting..."
                      : "جاري التصفير..."
                    : isEn
                    ? "Confirm Reset"
                    : "تأكيد إعادة التدريب"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default FaheemEvolutionLab;
