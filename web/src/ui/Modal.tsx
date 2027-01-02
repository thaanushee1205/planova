import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { X } from "lucide-react";

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { if (!ref.current?.open) ref.current?.showModal(); }, []);
  return (
    <dialog ref={ref} className="modal" aria-label={title} onCancel={(e) => { e.preventDefault(); onClose(); }} onMouseDown={(e) => { if (e.target === ref.current) onClose(); }}>
      <div className="flex flex-col gap-4 p-5">
        <header className="flex items-center gap-3">
          <h2 className="flex-1 text-2xl">{title}</h2>
          <button className="icon" onClick={onClose} aria-label="Close"><X size={20} /></button>
        </header>
        {children}
      </div>
    </dialog>
  );
}

type Ask = { message: string; action: string };
const Confirm = createContext<(message: string, action?: string) => Promise<boolean>>(async () => false);
export const useConfirm = () => useContext(Confirm);

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [ask, setAsk] = useState<(Ask & { done: (yes: boolean) => void }) | null>(null);
  const confirm = (message: string, action = "Delete") => new Promise<boolean>((done) => setAsk({ message, action, done }));
  const answer = (yes: boolean) => { ask?.done(yes); setAsk(null); };
  return (
    <Confirm.Provider value={confirm}>
      {children}
      {ask && (
        <Modal title="Are you sure?" onClose={() => answer(false)}>
          <p>{ask.message}</p>
          <div className="flex justify-end gap-2">
            <button className="btn soft" autoFocus onClick={() => answer(false)}>Cancel</button>
            <button className="btn danger" onClick={() => answer(true)}>{ask.action}</button>
          </div>
        </Modal>
      )}
    </Confirm.Provider>
  );
}
