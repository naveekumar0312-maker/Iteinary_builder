import React, { useEffect, useRef, useState } from "react";

interface IdleLogoutGuardProps {
  onLogout: () => Promise<void>;
  idleTimeoutMs?: number;
  warningSeconds?: number;
}

export const IdleLogoutGuard: React.FC<IdleLogoutGuardProps> = ({
  onLogout,
  idleTimeoutMs = 5 * 60 * 1000,
  warningSeconds = 30,
}) => {
  const [showWarning, setShowWarning] = useState(false);
  const [countdown, setCountdown] = useState(warningSeconds);
  const warnTimerRef = useRef<number | null>(null);
  const logoutTimerRef = useRef<number | null>(null);
  const tickRef = useRef<number | null>(null);

  const clearAllTimers = () => {
    if (warnTimerRef.current) window.clearTimeout(warnTimerRef.current);
    if (logoutTimerRef.current) window.clearTimeout(logoutTimerRef.current);
    if (tickRef.current) window.clearInterval(tickRef.current);
  };

  const resetTimers = () => {
    clearAllTimers();
    setShowWarning(false);
    setCountdown(warningSeconds);

    const warnAt = Math.max(1000, idleTimeoutMs - warningSeconds * 1000);
    warnTimerRef.current = window.setTimeout(() => {
      setShowWarning(true);
      setCountdown(warningSeconds);
      tickRef.current = window.setInterval(() => {
        setCountdown((prev) => (prev > 1 ? prev - 1 : 0));
      }, 1000);
    }, warnAt);

    logoutTimerRef.current = window.setTimeout(() => {
      clearAllTimers();
      onLogout();
    }, idleTimeoutMs);
  };

  useEffect(() => {
    resetTimers();
    const events = ["mousemove", "keydown", "mousedown", "scroll", "touchstart"];
    const onActivity = () => {
      if (!showWarning) {
        resetTimers();
      }
    };
    events.forEach((ev) => window.addEventListener(ev, onActivity, { passive: true }));
    return () => {
      clearAllTimers();
      events.forEach((ev) => window.removeEventListener(ev, onActivity));
    };
  }, [showWarning]);

  if (!showWarning) return null;

  return (
    <div className="modal d-block bg-dark bg-opacity-50" tabIndex={-1} style={{ zIndex: 1080 }}>
      <div className="modal-dialog modal-dialog-centered modal-sm">
        <div className="modal-content border-0 shadow">
          <div className="modal-header border-0 pb-0">
            <h6 className="modal-title fw-bold text-navy d-flex align-items-center gap-2">
              <i className="bi bi-clock-history text-warning" />
              Session Timeout Warning
            </h6>
          </div>
          <div className="modal-body small text-muted pt-2">
            You have been inactive for 5 minutes. You will be automatically logged out in{" "}
            <strong className="text-danger">{countdown}s</strong>.
          </div>
          <div className="modal-footer border-0 pt-0">
            <button type="button" className="btn btn-outline-danger btn-sm" onClick={onLogout}>
              Logout Now
            </button>
            <button type="button" className="btn btn-navy btn-sm" onClick={resetTimers}>
              Stay Logged In
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
