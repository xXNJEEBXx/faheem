import React from "react";

const FaheemAvatar = ({ state = "idle", size = "md", className = "" }) => {
  const currentImage =
    state === "thinking"
      ? "/assets/images/thinking.png"
      : state === "wink"
      ? "/assets/images/wink.png"
      : "/assets/images/idle.png";

  const sizeClasses = {
    xs: "w-10 h-10 border-2",
    sm: "w-12 h-12 border-2",
    md: "w-24 h-24 border-4",
    lg: "w-48 h-48 border-4",
    xl: "w-64 h-64 border-4",
  };

  return (
    <div className={`relative shrink-0 ${className}`}>
      <div
        className={`${
          sizeClasses[size] || sizeClasses.sm
        } rounded-full overflow-hidden border-absher-green shadow-md bg-white transition-all duration-300 flex items-center justify-center`}
      >
        <img
          src={currentImage}
          alt="Faheem Avatar"
          className="w-[93%] h-[93%] object-contain"
        />
      </div>
    </div>
  );
};

export default FaheemAvatar;
