import React from 'react';
import Modal from '../ui/Modal';
import Button from '../ui/Button';
import { SparklesIcon } from '../icons';
import { useUIContext } from '../../context/UIContext';

interface AiKeyMissingModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const AiKeyMissingModal: React.FC<AiKeyMissingModalProps> = ({ isOpen, onClose }) => {
  const { handleNavigate } = useUIContext();

  const handleSettingsClick = () => {
    onClose();
    handleNavigate('einstellungen', undefined, undefined, undefined, 'ki');
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="API-Schlüssel erforderlich">
      <div className="text-center space-y-6">
        <div className="flex justify-center">
            <div className="bg-[var(--color-accent-secondary-transparent-50)] p-4 rounded-full">
                <SparklesIcon className="w-12 h-12 text-[var(--color-accent-text)]" />
            </div>
        </div>

        <p className="text-[var(--color-text-secondary)]">
            Für die KI-Funktionen benötigen Sie Ihren persönlichen Google-Gemini-API-Schlüssel.
            Wie Sie ihn erstellen und hinterlegen, erfahren Sie in den Einstellungen unter „Künstliche Intelligenz“.
        </p>

        <div className="flex flex-col gap-3 pt-2">
            <Button onClick={handleSettingsClick} className="w-full justify-center !py-3">
                Zu den Einstellungen
            </Button>
            <Button variant="secondary" onClick={onClose} className="w-full justify-center">
                Abbrechen
            </Button>
        </div>
      </div>
    </Modal>
  );
};

export default AiKeyMissingModal;
