import React, { useState } from "react";
import FaheemAvatar from "./FaheemAvatar";

const AboutFaheem = ({
  onBack,
  onStartChallenge,
  isDark = false,
  toggleDarkMode,
  lang = "en",
  toggleLang,
}) => {
  const isEn = lang === "en";
  const [activeTab, setActiveTab] = useState("classic"); // 'classic' | 'evolution'

  const classicFeatures = isEn
    ? [
        {
          title: "Advanced AI",
          description:
            "Built on state-of-the-art language models to understand human intent and context.",
        },
        {
          title: "Natural Conversation",
          description:
            "Understands local dialects and communicates in warm, clear, everyday language.",
        },
        {
          title: "Fast & Efficient",
          description:
            "Saves time and simplifies complex government procedures into effortless steps.",
        },
        {
          title: "Safe & Reliable",
          description:
            "Protects your privacy and personal information with strict session isolation.",
        },
      ]
    : [
        {
          title: "ذكاء اصطناعي متقدم",
          description: "مبني على أحدث تقنيات الذكاء الاصطناعي لفهم احتياجاتك",
        },
        {
          title: "محادثة طبيعية",
          description: "يفهم لهجتك ويتحدث معك بلغة سهلة وواضحة",
        },
        {
          title: "سريع وفعال",
          description: "يختصر عليك الوقت ويوفر لك الخطوات المعقدة",
        },
        {
          title: "آمن وموثوق",
          description: "يحافظ على خصوصية بياناتك ومعلوماتك الشخصية",
        },
      ];

  const classicCapabilities = isEn
    ? [
        "Assisting with Absher procedures",
        "Answering government service inquiries",
        "Guiding you to the right services",
        "Explaining procedures step by step",
        "Resolving simple technical issues",
      ]
    : [
        "المساعدة في إجراءات أبشر",
        "الإجابة على الاستفسارات الحكومية",
        "توجيهك للخدمات المناسبة",
        "شرح الإجراءات خطوة بخطوة",
        "حل المشاكل التقنية البسيطة",
      ];

  const evolutionFeatures = isEn
    ? [
        {
          title: "Non-Neutral Percentage Scoring (No 50% Hedging)",
          description:
            "Instead of coarse ratings where models hide at the midpoint, the Detector must commit to a non-neutral percentage (51%–99% Human or 1%–49% Robot), preventing probability hedging.",
        },
        {
          title: "Autonomous Conversation Termination & Round-End ELO",
          description:
            "The Detector has a dedicated Stop Head deciding when to end the conversation and declare its final verdict (with a Wait Penalty and max turns). ELO ratings update only on the final verdict.",
        },
        {
          title: "Alternating 60% ⇄ 55% Curriculum & Checkpoint Pool",
          description:
            "Phase 1 freezes Faheem and trains the Detector until 60% sliding-window accuracy, saves a Checkpoint, then Phase 2 freezes the Detector and trains Faheem via GRPO against the Historical Checkpoint Pool until accuracy drops to 55%.",
        },
        {
          title: "Surrogate-Human Distillation & Fast Compression",
          description:
            "Once a Writer generation matures, it steps into the Human seat so smaller, faster Student Writers can train automated rounds against the Detector—compressing size before returning to real humans.",
        },
      ]
    : [
        {
          title: "تقييم مئوي بدون حياد (ممنوع 50%)",
          description:
            "بدلاً من تقييم يسمح للمُخمّن بالاختباء في المنتصف، يُجبر النموذج على اختيار نسبة صريحة (51%–99% إنسان أو 1%–49% روبوت) لمنع التحوّط (Hedging).",
        },
        {
          title: "قرار إنهاء المحادثة بيد المُخمّن وتصنيف ELO رقمي",
          description:
            "يمتلك المُخمّن رأس قرار إنهاء (Stop Head) يحدد متى يكتفي وينهي المحادثة لإعلان حكمه النهائي (مع ضريبة انتظار وسقف أدوار)، ولا يُحسب الـ ELO إلا عند الحسم النهائي.",
        },
        {
          title: "التدريب المتناوب (60% ⇄ 55%) ومجمع نقاط الحفظ",
          description:
            "تجميد فهيم وتدريب المُخمّن حتى 60% دقة في النافذة المتحركة ← حفظ نقطة حفظ وتجميد المُخمّن ← تدريب فهيم بـ GRPO ضد مجمع نقاط الحفظ حتى تنزل الدقة إلى 55%.",
        },
        {
          title: "تقطير المعرفة ببديل الإنسان (Surrogate-Human Distillation)",
          description:
            "وضع أفضل جيل متدرب من الكاتب مكان الإنسان لتدريب نماذج أصغر حجماً وأسرع تعلماً ضد المُخمّن آلياً قبل إعادتها للتعلم من البشر الحقيقيين.",
        },
      ];

  const evolutionCapabilities = isEn
    ? [
        "Writer Model built from scratch in PyTorch focusing 100% on authentic human text generation",
        "Dual-Head Detector Model (Binary Classifier + Autonomous Stop Head) with ascending per-turn loss weights",
        "Dynamic self-growing Arabic vocabulary learning new words on the fly",
        "Dynamic numeric ELO rating system updated upon round termination with live charts & event logs",
        "Surrogate-Human Distillation compressing model size & accelerating convergence",
      ]
    : [
        "نموذج كاتب (فهيم) مبني من الصفر بـ PyTorch يركز 100% على إتقان الأسلوب اللغوي البشري",
        "نموذج كاشف (المُخمّن) برأسين (تصنيف مئوي بدون 50% + رأس قرار إنهاء المحادثة) بأوزان خسارة تصاعدية",
        "قاموس عربي ديناميكي ذاتي النمو يضيف الكلمات الجديدة تلقائياً أثناء المحادثة",
        "نظام تصنيف ELO رقمي حي يتحدث تلقائياً عند حسم كل جولة مع رسوم بيانية وسجل أحداث كامل",
        "تقطير تنافسي بوضع الكاتب المتدرب مكان الإنسان لضغط حجم النماذج وتسريع تعلّمها",
      ];

  const isEvolution = activeTab === "evolution";
  const features = isEvolution ? evolutionFeatures : classicFeatures;
  const capabilities = isEvolution ? evolutionCapabilities : classicCapabilities;

  return (
    <div
      dir={isEn ? "ltr" : "rtl"}
      className={`min-h-screen flex flex-col transition-colors duration-300 ${
        isDark
          ? "bg-gray-900 text-gray-100"
          : "bg-gradient-to-b from-absher-light to-white text-gray-900"
      }`}
    >
      {/* Header */}
      <header className="w-full p-6 flex justify-between items-center">
        <button
          onClick={onBack}
          className={`flex items-center gap-2 transition-colors font-medium ${
            isDark
              ? "text-emerald-400 hover:text-emerald-300"
              : "text-absher-green hover:text-absher-dark"
          }`}
        >
          <svg
            className={`w-6 h-6 ${isEn ? "" : "transform rotate-180"}`}
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M15 19l-7-7 7-7"
            />
          </svg>
          <span>{isEn ? "Back" : "رجوع"}</span>
        </button>

        <div className="flex items-center gap-3">
          {toggleLang && (
            <button
              onClick={toggleLang}
              className={`px-3 py-1.5 rounded-xl text-sm font-bold transition-all shadow-sm border ${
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
              className={`p-2 rounded-xl transition-all shadow-sm border flex items-center justify-center text-lg ${
                isDark
                  ? "bg-gray-800 text-yellow-400 border-gray-700 hover:bg-gray-700"
                  : "bg-white text-gray-700 border-gray-200 hover:bg-gray-50"
              }`}
              title={isEn ? "Toggle Dark Mode" : "تغيير الوضع المظلم"}
            >
              {isDark ? "☀️" : "🌙"}
            </button>
          )}
          <div
            className={`text-2xl font-bold ${
              isDark ? "text-emerald-400" : "text-absher-green"
            }`}
          >
            فهيم | Faheem
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-grow container mx-auto px-4 py-8 max-w-4xl">
        {/* Hero Section */}
        <section className="text-center mb-10">
          <div className="flex justify-center mb-6">
            <FaheemAvatar state="wink" size="xl" />
          </div>
          <h1
            className={`text-4xl md:text-5xl font-bold mb-4 ${
              isDark ? "text-white" : "text-gray-800"
            }`}
          >
            {isEn ? "Meet " : "تعرّف على "}
            <span className={isDark ? "text-emerald-400" : "text-absher-green"}>
              {isEn ? "Faheem" : "فهيم"}
            </span>
          </h1>
          <p
            className={`text-xl max-w-2xl mx-auto leading-relaxed ${
              isDark ? "text-gray-300" : "text-gray-600"
            }`}
          >
            {isEn
              ? "Explore both independent experiences inside the Faheem platform: the classic Smart Chat Challenge and the from-scratch PyTorch Faheem Evolution Lab."
              : "استكشف النظامين المستقلّين في منصة فهيم: تحدي المحادثة الذكية الكلاسيكي، ومختبر فهيم التطوري المبني بالتعلم التعزيزي التنافسي."}
          </p>
        </section>

        {/* System Switcher Tabs */}
        <section className="flex justify-center mb-10">
          <div
            className={`inline-flex flex-wrap justify-center gap-2 p-1.5 rounded-2xl border shadow-sm ${
              isDark
                ? "bg-gray-800/90 border-gray-700"
                : "bg-white border-gray-200"
            }`}
          >
            <button
              type="button"
              onClick={() => setActiveTab("classic")}
              className={`px-5 py-2.5 rounded-xl text-sm sm:text-base font-bold transition-all flex items-center gap-2 ${
                !isEvolution
                  ? "bg-[#007C5A] text-white shadow-md"
                  : isDark
                  ? "text-gray-300 hover:bg-gray-700"
                  : "text-gray-600 hover:bg-gray-100"
              }`}
            >
              <span>💬</span>
              <span>
                {isEn ? "Smart Chat Challenge (v1)" : "تحدي المحادثة الذكية"}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("evolution")}
              className={`px-5 py-2.5 rounded-xl text-sm sm:text-base font-bold transition-all flex items-center gap-2 ${
                isEvolution
                  ? "bg-purple-600 text-white shadow-md"
                  : isDark
                  ? "text-gray-300 hover:bg-gray-700"
                  : "text-gray-600 hover:bg-gray-100"
              }`}
            >
              <span>🧬</span>
              <span>
                {isEn ? "Faheem Evolution Lab (v2)" : "مختبر فهيم التطوري"}
              </span>
            </button>
          </div>
        </section>

        {/* Overview / Mission Card */}
        <section
          className={`rounded-2xl shadow-lg p-8 mb-12 border ${
            isDark
              ? "bg-gray-800 border-gray-700"
              : "bg-white border-transparent"
          }`}
        >
          <h2
            className={`text-2xl font-bold mb-4 text-center ${
              isDark ? "text-white" : "text-gray-800"
            }`}
          >
            {isEvolution
              ? isEn
                ? "Faheem Evolution Lab — Engineering Vision"
                : "مختبر فهيم التطوري — الجوهر الهندسي"
              : isEn
              ? "Smart Chat Challenge — Our Mission"
              : "تحدي المحادثة الذكية — مهمتنا"}
          </h2>
          <p
            className={`text-lg text-center leading-relaxed ${
              isDark ? "text-gray-300" : "text-gray-600"
            }`}
          >
            {isEvolution
              ? isEn
                ? "Our Evolution Lab trains custom PyTorch models from scratch to converse like real humans via alternating adversarial checkpoints (60% ⇄ 55%), GRPO, and surrogate-human distillation—completely independent from the classic LLM challenge."
                : "يركز مختبر فهيم التطوري على تدريب نماذج مخصصة من الصفر بـ PyTorch لتتقن أسلوب المحادثة البشرية عبر التدريب التنافسي المتناوب (60% ⇄ 55%) و GRPO والتقطير الذاتي ببديل الإنسان، بشكل مستقل تماماً عن النظام الكلاسيكي."
              : isEn
              ? "We strive to transform government services from rigid procedures into a warm, effortless conversation. In the Smart Chat Challenge, you test whether you can tell Faheem apart from a real human."
              : "نسعى لتحويل التعامل مع الخدمات الحكومية من تجربة معقدة إلى محادثة بسيطة وودية. في تحدي المحادثة الذكية، تختبر قدرتك على التمييز بين أسلوب فهيم والإنسان في حوار أعمى."}
          </p>
        </section>

        {/* Features Grid */}
        <section className="mb-12">
          <h2
            className={`text-2xl font-bold mb-8 text-center ${
              isDark ? "text-white" : "text-gray-800"
            }`}
          >
            {isEvolution
              ? isEn
                ? "4 Core Engineering Innovations"
                : "الركائز الهندسية الأربع"
              : isEn
              ? "Faheem's Features"
              : "مميزات فهيم"}
          </h2>
          <div className="grid md:grid-cols-2 gap-6">
            {features.map((feature, index) => (
              <div
                key={index}
                className={`rounded-xl shadow-md p-6 hover:shadow-lg transition-shadow ${
                  isEn ? "border-l-4" : "border-r-4"
                } ${
                  isEvolution
                    ? isDark
                      ? "bg-gray-800 border-purple-500"
                      : "bg-white border-purple-600"
                    : isDark
                    ? "bg-gray-800 border-emerald-500"
                    : "bg-white border-absher-green"
                }`}
              >
                <h3
                  className={`text-xl font-bold mb-2 ${
                    isDark ? "text-white" : "text-gray-800"
                  }`}
                >
                  {feature.title}
                </h3>
                <p className={isDark ? "text-gray-300" : "text-gray-600"}>
                  {feature.description}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Capabilities Section */}
        <section
          className={`rounded-2xl p-8 mb-12 border ${
            isEvolution
              ? isDark
                ? "bg-purple-950/30 border-purple-800/40"
                : "bg-purple-50 border-purple-100"
              : isDark
              ? "bg-emerald-950/30 border-emerald-800/40"
              : "bg-absher-green/10 border-transparent"
          }`}
        >
          <h2
            className={`text-2xl font-bold mb-6 text-center ${
              isDark ? "text-white" : "text-gray-800"
            }`}
          >
            {isEvolution
              ? isEn
                ? "How the Evolution Lab Works"
                : "آلية عمل مختبر فهيم التطوري"
              : isEn
              ? "What Can Faheem Do?"
              : "ماذا يستطيع فهيم فعله؟"}
          </h2>
          <ul className="space-y-4 max-w-2xl mx-auto">
            {capabilities.map((capability, index) => (
              <li
                key={index}
                className={`flex items-center gap-3 text-lg ${
                  isDark ? "text-gray-200" : "text-gray-700"
                }`}
              >
                <span
                  className={`w-8 h-8 text-white rounded-full flex items-center justify-center text-sm font-bold flex-shrink-0 ${
                    isEvolution ? "bg-purple-600" : "bg-absher-green"
                  }`}
                >
                  ✓
                </span>
                {capability}
              </li>
            ))}
          </ul>
        </section>

        {/* CTA Section */}
        <section className="text-center mb-12">
          <div
            className={`rounded-2xl shadow-lg p-8 max-w-2xl mx-auto border ${
              isDark
                ? "bg-gray-800 border-gray-700"
                : "bg-white border-transparent"
            }`}
          >
            <h3
              className={`text-xl font-bold mb-3 ${
                isDark ? "text-white" : "text-gray-800"
              }`}
            >
              {isEvolution
                ? isEn
                  ? "Ready to try Faheem Evolution Lab?"
                  : "جاهز لتجربة مختبر فهيم التطوري؟"
                : isEn
                ? "Ready to try Smart Chat Challenge?"
                : "جاهز لتجربة تحدي المحادثة الذكية؟"}
            </h3>
            <p
              className={`leading-relaxed mb-6 ${
                isDark ? "text-gray-300" : "text-gray-600"
              }`}
            >
              {isEvolution
                ? isEn
                  ? "Chat naturally with Faheem while the Detector evaluates every message with non-neutral percentages, decides when to terminate the round, updates live ELO ratings, and runs real PyTorch training updates."
                  : "تحدث بشكل طبيعي مع فهيم وشاهد تقييم المُخمّن المئوي بدون حياد، قراره بإنهاء المحادثة، تحديث نقاط الـ ELO، ودورات التدريب المتناوب والتقطير الذاتي مباشرة."
                : isEn
                ? "Enter a blind chat match, test Faheem's Saudi dialect and natural timing, export your conversation report, and see if you can uncover the opponent's identity."
                : "ادخل في محادثة عمياء لاختبار أسلوب فهيم باللهجة السعودية، وصدّر تقرير محادثتك، واكتشف ما إذا كنت تستطيع تمييز هوية الطرف الآخر."}
            </p>

            <div className="flex flex-col sm:flex-row justify-center gap-3">
              <button
                onClick={() =>
                  onStartChallenge(isEvolution ? "evolution" : "classic")
                }
                className={`px-7 py-3.5 text-white rounded-xl text-base font-bold shadow-lg transition-all transform hover:scale-105 ${
                  isEvolution
                    ? "bg-purple-600 hover:bg-purple-700"
                    : "bg-absher-green hover:bg-absher-dark"
                }`}
              >
                {isEvolution
                  ? isEn
                    ? "Open Faheem Evolution Lab 🧬"
                    : "دخول مختبر فهيم التطوري 🧬"
                  : isEn
                  ? "Start Smart Chat Challenge 💬"
                  : "ابدأ تحدي المحادثة الذكية 💬"}
              </button>
              <button
                onClick={() => onStartChallenge(null)}
                className={`px-6 py-3.5 rounded-xl text-base font-bold border transition-all ${
                  isDark
                    ? "bg-gray-900 border-gray-700 text-gray-200 hover:bg-gray-700"
                    : "bg-gray-50 border-gray-200 text-gray-700 hover:bg-gray-100"
                }`}
              >
                {isEn ? "Compare Both Systems 🏆" : "عرض خيارات تحدي أبشر 🏆"}
              </button>
            </div>
          </div>
        </section>

        {/* Team Section */}
        <section className="text-center mb-12">
          <h2
            className={`text-2xl font-bold mb-4 ${
              isDark ? "text-white" : "text-gray-800"
            }`}
          >
            {isEn ? "Development Team" : "فريق التطوير"}
          </h2>
          <p
            className={`text-lg mb-6 ${
              isDark ? "text-gray-300" : "text-gray-600"
            }`}
          >
            {isEn
              ? "Faheem is an experimental project built with passion to elevate user experience in digital government services."
              : "فهيم هو مشروع تجريبي تم تطويره بشغف لتحسين تجربة المستخدم في الخدمات الحكومية الرقمية."}
          </p>
          <div className="inline-block bg-gradient-to-r from-absher-green to-emerald-500 text-white px-8 py-4 rounded-xl shadow-lg">
            <p className="font-bold text-lg">
              {isEn
                ? "Demo Version - نسخة تجريبية"
                : "نسخة تجريبية - Demo Version"}
            </p>
            <p className="text-sm opacity-90">
              {isEn ? "© 2026 Faheem Team" : "© 2026 فريق فهيم"}
            </p>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer
        className={`w-full text-center py-4 text-xs mt-auto ${
          isDark ? "text-gray-500" : "text-gray-400"
        }`}
      >
        {isEn
          ? "Developed by Faheem Team © 2026"
          : "تطوير فريق فهيم © 2026"}
      </footer>
    </div>
  );
};

export default AboutFaheem;
