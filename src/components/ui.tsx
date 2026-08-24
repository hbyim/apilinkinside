import { useEffect, useState } from "react";

export function Toast({ message }: { message?: string }) {
  if (!message) return null;
  return <div className="toast">{message}</div>;
}

export function useToast() {
  const [message, setMessage] = useState("");
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(""), 2400);
    return () => clearTimeout(timer);
  }, [message]);
  return { message, show: setMessage };
}

export function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
    </label>
  );
}

export function CopyButton({ value }: { value: string }) {
  const { message, show } = useToast();
  return (
    <>
      <button
        type="button"
        className="btn secondary"
        onClick={async () => {
          await navigator.clipboard.writeText(value);
          show("복사했습니다.");
        }}
      >
        복사
      </button>
      <Toast message={message} />
    </>
  );
}
