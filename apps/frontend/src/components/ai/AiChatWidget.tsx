import React, { useState } from 'react';
import type { MedicalService } from '@citassistema/shared-types';
import type { ClinicBranding } from '../../context/ClinicBrandingContext';
import { MaterialIcon } from '../ui/MaterialIcon';
import './AiChatWidget.css';

interface AiChatWidgetProps {
  onStartBooking?: (specialtyId?: string, serviceId?: string) => void;
  branding?: ClinicBranding | null;
  services?: MedicalService[];
  bookingAvailable?: boolean;
}

type Message = { id: number; sender: 'user' | 'assistant'; text: string };

/** Asistente guiado basado en el catálogo y los datos públicos de la clínica. */
export const AiChatWidget: React.FC<AiChatWidgetProps> = ({ onStartBooking, branding, services = [], bookingAvailable = true }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);
  const clinicName = branding?.name || 'el centro de atención';
  const configuredPhone = branding?.whatsappNumber || branding?.phone || '';
  const whatsappNumber = configuredPhone.replace(/\D/g, '');
  const hasWhatsapp = whatsappNumber.length >= 8 && whatsappNumber.length <= 15 && !whatsappNumber.startsWith('0');
  const whatsappUrl = `https://wa.me/${whatsappNumber}`;

  const send = (message: string) => {
    const question = message.trim();
    if (!question) return;
    const query = question.toLocaleLowerCase('es');
    let answer: string;
    if (/dolor|duele|síntoma|sintoma|medicamento|diagn[oó]stico|fiebre|lesi[oó]n/.test(query)) {
      answer = 'No puedo emitir diagnósticos ni indicar medicamentos. Para recibir orientación, contacta con el centro o agenda una consulta.';
    } else if (/precio|costo|tarifa|cu[aá]nto|servicio/.test(query)) {
      const active = services.filter((service) => service.isActive !== false);
      answer = active.length
        ? `Estos son algunos servicios publicados:\n${active.slice(0, 5).map((service) => `• ${service.name}: ${service.currency} ${Number(service.price).toFixed(2)}`).join('\n')}\nConsulta el catálogo para ver todos los servicios.`
        : 'El catálogo de servicios no está disponible en este momento. Consulta con el centro.';
    } else if (/ubicaci[oó]n|direcci[oó]n|d[oó]nde|tel[eé]fono|contacto/.test(query)) {
      answer = [branding?.address && `Dirección: ${branding.address}`, branding?.phone && `Teléfono: ${branding.phone}`].filter(Boolean).join('\n') || 'Los datos de contacto aún no están disponibles. Revisa la sección de contacto del centro.';
    } else {
      answer = 'Puedo mostrarte los servicios publicados y los datos de contacto. También puedes iniciar una reserva o escribir al centro.';
    }
    setMessages((current) => [...current, { id: Date.now(), sender: 'user', text: question }, { id: Date.now() + 1, sender: 'assistant', text: answer }]);
    setInput('');
  };

  return <div className="public-assistance" id="ai-widget-root">
    {!isOpen && hasWhatsapp && <a className="public-assistance__whatsapp" href={whatsappUrl} target="_blank" rel="noopener noreferrer" aria-label="Contactar por WhatsApp" title="Contactar por WhatsApp">
      <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M20.5 11.6a8.5 8.5 0 0 1-12.7 7.4L3.5 20.5l1.4-4.2a8.5 8.5 0 1 1 15.6-4.7Z" /><path d="M8.5 7.7c.3-.5.6-.5.9-.5s.5.1.7.5l.7 1.6c.1.3 0 .5-.2.7l-.5.6c.5 1 1.3 1.8 2.3 2.3l.6-.5c.2-.2.4-.3.7-.2l1.6.7c.4.2.5.4.5.7s0 .6-.5.9c-.5.4-1.1.6-1.8.5-2.8-.5-5.4-3-5.9-5.9-.1-.7.1-1.3.5-1.8Z" /></svg>
    </a>}
    {!isOpen ? <button type="button" id="btn-open-ai-chat" className="public-assistance__open" onClick={() => setIsOpen(true)} aria-label="Abrir asistente virtual"><MaterialIcon name="support_agent" size={21} /><span>Asistente virtual</span></button> : <section className="public-assistance__panel" role="dialog" aria-label="Asistente virtual">
      <header className="public-assistance__header"><div><strong>Asistente virtual</strong><span>{clinicName}</span></div><button type="button" onClick={() => setIsOpen(false)} aria-label="Cerrar asistente"><MaterialIcon name="close" size={20} /></button></header>
      <div className="public-assistance__messages" aria-live="polite"><p>Hola, puedo ayudarte a consultar servicios y datos de contacto de {clinicName}.</p>{messages.map((message) => <p className={`public-assistance__message--${message.sender}`} key={message.id}>{message.text}</p>)}</div>
      <div className="public-assistance__actions"><button type="button" onClick={() => send('Precios de servicios')}>Ver servicios</button>{bookingAvailable && <button type="button" onClick={() => onStartBooking?.()}>Agendar cita</button>}{hasWhatsapp && <a href={whatsappUrl} target="_blank" rel="noopener noreferrer">WhatsApp</a>}</div>
      <form className="public-assistance__form" onSubmit={(event) => { event.preventDefault(); send(input); }}><label className="public-assistance__sr" htmlFor="ai-chat-input">Escribe tu consulta</label><input id="ai-chat-input" value={input} onChange={(event) => setInput(event.target.value)} placeholder="Escribe tu consulta" /><button type="submit" aria-label="Enviar consulta"><MaterialIcon name="send" size={20} /></button></form>
    </section>}
  </div>;
};

export default AiChatWidget;
