import { TriangleAlert } from 'lucide-react';

import { useUIStore } from '../../stores/uiStore.js';
import Button from './Button.jsx';
import Modal from './Modal.jsx';

/** Stays open until it is read. For anything the user tried to save or add that did not happen. */
const NoticeDialog = () => {
  const notice = useUIStore((s) => s.notice);
  const close = useUIStore((s) => s.closeNotice);

  if (!notice) return null;

  const { title, message, steps = [], actionLabel, onAction } = notice;
  return (
    <Modal
      isOpen
      onClose={close}
      title={title}
      size="sm"
      layerClass="z-[60]"
      closeOnBackdrop={false}
      footer={
        <>
          {actionLabel ? (
            <Button
              variant="secondary"
              onClick={() => {
                close();
                onAction?.();
              }}
            >
              {actionLabel}
            </Button>
          ) : null}
          <Button onClick={close}>OK</Button>
        </>
      }
    >
      <div role="alert" className="space-y-4 text-sm">
        <div className="flex items-start gap-3 rounded-md border border-red-200 bg-red-50 p-3">
          <TriangleAlert size={20} className="mt-0.5 shrink-0 text-red-600" />
          <div className="min-w-0">
            <div className="font-semibold text-red-700">Reason</div>
            <p className="whitespace-pre-line break-words text-gray-900">{message}</p>
          </div>
        </div>
        {steps.length ? (
          <div>
            <div className="font-semibold text-gray-900">What to do now</div>
            <ol className="mt-1 list-decimal space-y-1 pl-5 text-gray-700">
              {steps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
          </div>
        ) : null}
      </div>
    </Modal>
  );
};

export default NoticeDialog;
