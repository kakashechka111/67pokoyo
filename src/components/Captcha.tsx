/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from "react";
import { Check } from "lucide-react";

interface CaptchaProps {
  onVerify: (verified: boolean) => void;
  verified: boolean;
}

export default function Captcha({ onVerify, verified }: CaptchaProps) {
  const [loading, setLoading] = useState(false);

  const handleCheckboxClick = () => {
    if (verified || loading) return;

    setLoading(true);
    // Simulate reCAPTCHA verification processing
    setTimeout(() => {
      setLoading(false);
      onVerify(true);
    }, 1200);
  };

  return (
    <div id="captcha-box" className="bg-[#111214] border border-[#23252a] rounded-none p-3 flex items-center justify-between w-full max-w-[302px] h-[78px] font-sans text-gray-200 select-none">
      <div className="flex items-center space-x-3.5">
        <button
          type="button"
          onClick={handleCheckboxClick}
          className={`w-[28px] h-[28px] border-2 rounded-none cursor-pointer flex items-center justify-center transition-all bg-[#1c1d20] ${
            verified
              ? "border-[#89b33a]"
              : loading
              ? "border-amber-500"
              : "border-[#34373d] hover:border-[#41454d]"
          }`}
          disabled={loading || verified}
        >
          {verified && (
            <svg
              className="w-[20px] h-[20px] text-[#89b33a]"
              fill="none"
              stroke="currentColor"
              strokeWidth="3.5"
              viewBox="0 0 24 24"
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
            </svg>
          )}
          {loading && (
            <div className="w-4 h-4 border-2 border-[#89b33a] border-t-transparent rounded-none animate-spin"></div>
          )}
        </button>
        <span className="text-[13.5px] font-normal text-gray-300">Я не робот</span>
      </div>

      <div className="flex flex-col items-center justify-center space-y-0.5 pr-1">
        <div className="w-[30px] h-[30px] relative">
          {/* Custom drawing of the reCAPTCHA blue loop logo */}
          <svg className="w-full h-full text-[#89b33a]" viewBox="0 0 24 24" fill="currentColor">
            <path d="M19 8l-4 4h3c0 3.31-2.69 6-6 6-1.01 0-1.97-.25-2.8-.7l-1.46 1.46C8.97 19.54 10.43 20 12 20c4.42 0 8-3.58 8-8h3l-4-4zM6 12c0-3.31 2.69-6 6-6 1.01 0 1.97.25 2.8.7l1.46-1.46C15.03 4.46 13.57 4 12 4c-4.42 0-8 3.58-8 8H1l4 4 4-4H6z"/>
          </svg>
        </div>
        <span className="text-[8px] font-bold text-gray-400 tracking-wide uppercase leading-none">reCAPTCHA</span>
        <div className="flex space-x-1 text-[8px] text-gray-500">
          <a href="#" className="hover:underline">Конфиденциальность</a>
        </div>
      </div>
    </div>
  );
}
