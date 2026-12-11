import React, { useState } from "react";
import SmartChatChallenge from "./SmartChatChallenge";
import FaheemEvolutionLab from "./FaheemEvolutionLab";
import FaheemAvatar from "./FaheemAvatar";

const AbsherChallenge = ({
  onBack,
  initialMode = null,
  isDark = false,
  toggleDarkMode,
  lang = "en",
  toggleLang,
}) => {
  const [selectedMode, setSelectedMode] = useState(initialMode);
  const isEn = lang === "en";

  if (selectedMode === "classic") {
    return (
      <SmartChatChallenge
        onBack={onBack}
        onChangeMode={() => setSelectedMode(null)}
        isDark={isDark}
        toggleDarkMode={toggleDarkMode}
        lang={lang}
        toggleLang={toggleLang}
      />
    );
  }

  if (selectedMode === "evolution") {
    return (
      <FaheemEvolutionLab
        onBack={onBack}
        onChangeMode={() => setSelectedMode(null)}
        isDark={isDark}
        toggleDarkMode={toggleDarkMode}
        lang={lang}
        toggleLang={toggleLang}
      />
    );
  }

  return (
    <div
      dir={isEn ? "ltr" : "rtl"}
      className={`min-h-screen flex flex-col font-sans transition-colors duration-300 ${
        isDark
          ? "bg-gradient-to-b from-gray-950 via-gray-900 to-gray-950 text-gray-100"
          : "bg-gradient-to-b from-absher-light via-white to-gray-50 text-gray-900"
      }`}
    >
      {/* Header */}
      <header
        className={`w-full px-6 py-4 flex justify-between items-center border-b transition-colors duration-300 ${
          isDark
            ? "bg-gray-900/90 border-gray-800"
            : "bg-white/90 border-gray-200"
        }`}
      >
        <button
          onClick={onBack}
          className={`flex items-center gap-2 transition-colors font-bold ${
            isDark
              ? "text-gray-300 hover:text-emerald-400"
              : "text-gray-600 hover:text-[#007C5A]"
          }`}
        >
          <svg
            className={`w-5 h-5 ${isEn ? "transform rotate-180" : ""}`}
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2"
              d="M14 5l7 7m0 0l-7 7m7-7H3"
            />
          </svg>
          <span>{isEn ? "Back to Home" : "العودة للرئيسية"}</span>
        </button>

        <h1
          className={`text-lg sm:text-xl font-bold ${
            isDark ? "text-emerald-400" : "text-[#007C5A]"
          }`}
        >
          {isEn ? "Absher Challenge" : "تحدي أبشر"}
        </h1>

        <div className="flex items-center gap-2">
          {toggleLang && (
            <button
              onClick={toggleLang}
              className={`px-3 py-1.5 rounded-xl text-sm font-bold shadow-sm border transition-all ${
                isDark
                  ? "bg-gray-800 text-gray-200 border-gray-700 hover:bg-gray-700"
                  : "bg-white text-gray-700 border-gray-200 hover:bg-gray-50"
              }`}
              title={isEn ? "تغيير اللغة للعربية" : "Switch to English"}
            >
              {isEn ? "عربي" : "EN"}
            </button>
          )}

          {toggleDarkMode && (
            <button
              onClick={toggleDarkMode}
              className={`px-3 py-1.5 rounded-xl text-lg font-bold shadow-sm border transition-all flex items-center justify-center ${
                isDark
                  ? "bg-gray-800 text-yellow-400 border-gray-700 hover:bg-gray-700"
                  : "bg-white text-gray-700 border-gray-200 hover:bg-gray-50"
              }`}
              title={isEn ? "Toggle Dark Mode" : "تغيير الوضع المظلم"}
            >
              {isDark ? "☀️" : "🌙"}
            </button>
          )}
        </div>
      </header>

      {/* Main Selector */}
      <main className="flex-1 flex flex-col items-center justify-center px-4 py-10 sm:py-14">
        <div className="max-w-5xl w-full space-y-10">
          {/* Intro */}
          <div className="text-center space-y-4">
            <div className="flex justify-center">
              <FaheemAvatar state="wink" size="md" />
            </div>
            <h2
              className={`text-3xl sm:text-4xl font-extrabold tracking-tight ${
                isDark ? "text-white" : "text-gray-900"
              }`}
            >
              {isEn
                ? "Choose Your Challenge System"
                : "اختر نظام التجربة في تحدي أبشر"}
            </h2>
            <p
              className={`text-base sm:text-lg max-w-2xl mx-auto leading-relaxed ${
                isDark ? "text-gray-400" : "text-gray-600"
              }`}
            >
              {isEn
                ? "Two completely independent systems — experience the classic human-vs-AI Turing conversation or enter the from-scratch PyTorch competitive RL lab."
                : "نظامان مستقلّان تماماً — اختر بين تجربة المحادثة الذكية الكلاسيكية لكشف الهوية أو الدخول إلى مختبر فهيم التطوري المبني بالتعلم التعزيزي التنافسي."}
            </p>
          </div>

          {/* Two Independent System Cards */}
          <div className="grid md:grid-cols-2 gap-6 lg:gap-8">
            {/* System 1: Classic (Old System) */}
            <div
              onClick={() => setSelectedMode("classic")}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  setSelectedMode("classic");
                }
              }}
              className={`group relative rounded-3xl p-7 sm:p-8 border-2 transition-all duration-300 cursor-pointer flex flex-col justify-between shadow-lg hover:shadow-2xl hover:-translate-y-1 ${
                isDark
                  ? "bg-gray-900 border-emerald-800/70 hover:border-emerald-400"
                  : "bg-white border-emerald-200 hover:border-[#007C5A]"
              }`}
            >
              <div className="space-y-5">
                <div className="flex items-center justify-between gap-3">
                  <span
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold ${
                      isDark
                        ? "bg-emerald-950/80 text-emerald-300 border border-emerald-800"
                        : "bg-emerald-50 text-[#007C5A] border border-emerald-200"
                    }`}
                  >
                    <span>💬</span>
                    <span>{isEn ? "Classic System" : "النظام الكلاسيكي"}</span>
                  </span>
                  <span
                    className={`text-xs font-mono px-2.5 py-1 rounded-lg ${
                      isDark
                        ? "bg-gray-800 text-gray-300"
                        : "bg-gray-100 text-gray-600"
                    }`}
                  >
                    v1 • LLM Arena
                  </span>
                </div>

                <div className="space-y-2">
                  <h3
                    className={`text-2xl font-extrabold ${
                      isDark
                        ? "text-white group-hover:text-emerald-400"
                        : "text-gray-900 group-hover:text-[#007C5A]"
                    } transition-colors`}
                  >
                    {isEn ? "Smart Chat Challenge" : "تحدي المحادثة الذكية"}
                  </h3>
                  <p
                    className={`text-sm sm:text-base leading-relaxed ${
                      isDark ? "text-gray-300" : "text-gray-600"
                    }`}
                  >
                    {isEn
                      ? "A blind Turing-style chat match against Faheem. Converse freely in Saudi Arabic or English, analyze conversational cues, and decide whether your opponent is human or AI."
                      : "مواجهة محادثة عمياء لاختبار قدرتك على التمييز بين الإنسان والذكاء الاصطناعي. تحدّث بعفوية وحلّل الأسلوب ثم اتخذ قرارك بكشف هوية الطرف الآخر."}
                  </p>
                </div>

                <ul className="space-y-2.5 pt-2">
                  {(isEn
                    ? [
                        "Blind identity reveal challenge (Human vs. AI)",
                        "Voice input & text-to-speech playback",
                        "Printable PDF/HTML conversation report & Admin analytics",
                      ]
                    : [
                        "اختبار كشف الهوية العمياء (هل الخصم إنسان أم ذكاء اصطناعي؟)",
                        "دعم التحدث بالصوت وقراءة الردود صوتياً",
                        "تصدير تقرير المحادثة وحفظ النتائج في لوحة الإدارة",
                      ]
                  ).map((item, idx) => (
                    <li
                      key={idx}
                      className={`flex items-start gap-2.5 text-sm ${
                        isDark ? "text-gray-300" : "text-gray-700"
                      }`}
                    >
                      <span className="mt-0.5 text-emerald-500 font-bold">
                        ✓
                      </span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="pt-7">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedMode("classic");
                  }}
                  className="w-full py-3.5 px-6 rounded-2xl bg-[#007C5A] hover:bg-[#00664a] text-white font-bold text-base shadow-md shadow-[#007C5A]/25 transition-all"
                >
                  {isEn
                    ? "Enter Smart Chat Challenge"
                    : "دخول تحدي المحادثة الذكية"}
                </button>
              </div>
            </div>

            {/* System 2: Evolution Lab (New System) */}
            <div
              onClick={() => setSelectedMode("evolution")}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  setSelectedMode("evolution");
                }
              }}
              className={`group relative rounded-3xl p-7 sm:p-8 border-2 transition-all duration-300 cursor-pointer flex flex-col justify-between shadow-lg hover:shadow-2xl hover:-translate-y-1 ${
                isDark
                  ? "bg-gray-900 border-purple-800/70 hover:border-purple-400"
                  : "bg-white border-purple-200 hover:border-purple-600"
              }`}
            >
              <div className="space-y-5">
                <div className="flex items-center justify-between gap-3">
                  <span
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold ${
                      isDark
                        ? "bg-purple-950/80 text-purple-300 border border-purple-800"
                        : "bg-purple-50 text-purple-700 border border-purple-200"
                    }`}
                  >
                    <span>🧬</span>
                    <span>{isEn ? "New System" : "النظام الجديد"}</span>
                  </span>
                  <span
                    className={`text-xs font-mono px-2.5 py-1 rounded-lg ${
                      isDark
                        ? "bg-gray-800 text-purple-300"
                        : "bg-purple-50 text-purple-700"
                    }`}
                  >
                    v2 • PyTorch RL
                  </span>
                </div>

                <div className="space-y-2">
                  <h3
                    className={`text-2xl font-extrabold ${
                      isDark
                        ? "text-white group-hover:text-purple-400"
                        : "text-gray-900 group-hover:text-purple-700"
                    } transition-colors`}
                  >
                    {isEn ? "Faheem Evolution Lab" : "مختبر فهيم التطوري"}
                  </h3>
                  <p
                    className={`text-sm sm:text-base leading-relaxed ${
                      isDark ? "text-gray-300" : "text-gray-600"
                    }`}
                  >
                    {isEn
                      ? "An adversarial reinforcement learning laboratory built from scratch in PyTorch. Watch Faheem (Writer) compete live against the Detector with strict non-neutral scoring, live ELO charts, and self-distillation."
                      : "مختبر تعلّم تعزيزي تنافسي مبني من الصفر بـ PyTorch، يتنافس فيه «فهيم الكاتب» ضد «المُخمّن الكاشف» لحظياً مع تقييم مئوي بدون حياد، تصنيف ELO حي، وتدريب متناوب."}
                  </p>
                </div>

                <ul className="space-y-2.5 pt-2">
                  {(isEn
                    ? [
                        "Non-neutral Detector scoring (≠ 50%) & autonomous round termination",
                        "Alternating 60% ⇄ 55% curriculum with live ELO & accuracy charts",
                        "Dynamic self-growing Arabic vocabulary, GRPO & surrogate distillation",
                      ]
                    : [
                        "تقييم مئوي صارم بدون حياد (≠ 50%) وإنهاء تلقائي للجولة بيد المُخمّن",
                        "تدريب متناوب (60% ⇄ 55%) مع رسوم بيانية حية للـ ELO والدقة",
                        "قاموس عربي ديناميكي يتعلم كلماتك فورياً مع GRPO وتقطير المعرفة",
                      ]
                  ).map((item, idx) => (
                    <li
                      key={idx}
                      className={`flex items-start gap-2.5 text-sm ${
                        isDark ? "text-gray-300" : "text-gray-700"
                      }`}
                    >
                      <span className="mt-0.5 text-purple-500 font-bold">
                        ✓
                      </span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="pt-7">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedMode("evolution");
                  }}
                  className="w-full py-3.5 px-6 rounded-2xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-base shadow-md shadow-purple-600/25 transition-all"
                >
                  {isEn
                    ? "Enter Faheem Evolution Lab"
                    : "دخول مختبر فهيم التطوري"}
                </button>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

export default AbsherChallenge;
