import { createContext, useContext, useMemo, useState } from 'react';

const UICtx = createContext(null);
const ModalCtx = createContext(null);
export const useUI = () => useContext(UICtx);

/**
 * In-app dialogs, modals and toasts (no window.alert/confirm, so they work everywhere).
 * NOTE: the modal itself is drawn by <ModalHost/>, which must sit INSIDE the data provider,
 * because modal forms (student, exam, profile...) read the data store.
 */
export function UIProvider({ children }) {
  const [modal, setModal] = useState(null);
  const [dlg, setDlg] = useState(null);
  const [toast, setToast] = useState('');

  const api = useMemo(() => ({
    open: node => setModal(node),
    close: () => setModal(null),
    alert: msg => setDlg({ msg }),
    ask: (msg, yes, label = 'Yes, continue', no) => setDlg({ msg, yes, label, no }),
    toast: msg => { setToast(msg); setTimeout(() => setToast(''), 2200); }
  }), []);

  return (
    <UICtx.Provider value={api}>
      <ModalCtx.Provider value={modal}>
        {children}
      </ModalCtx.Provider>
      {dlg && (
        <div className="m on center" style={{ zIndex: 30 }}>
          <div className="dialog">
            <p style={{ whiteSpace: 'pre-wrap' }}>{dlg.msg}</p>
            <div className="row">
              {dlg.yes ? (
                <>
                  <button className="b dg" onClick={() => { setDlg(null); dlg.yes(); }}>{dlg.label}</button>
                  <button className="b" onClick={() => { setDlg(null); dlg.no && dlg.no(); }}>Cancel</button>
                </>
              ) : (
                <button className="b p" onClick={() => setDlg(null)}>OK</button>
              )}
            </div>
          </div>
        </div>
      )}
      {toast && <div className="toast">{toast}</div>}
    </UICtx.Provider>
  );
}

/** Renders the currently open modal. Place inside the DataProvider. */
export function ModalHost() {
  const modal = useContext(ModalCtx);
  const ui = useUI();
  if (!modal) return null;
  return (
    <div className="m on" onMouseDown={e => e.target === e.currentTarget && ui.close()}>
      <div>{modal}</div>
    </div>
  );
}
