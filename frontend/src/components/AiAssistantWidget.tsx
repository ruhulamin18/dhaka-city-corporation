'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'motion/react';
import { AlertCircle, ArrowRight, ArrowUp, MessageSquareText, Send, X } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { useDialogA11y } from '@/hooks/useDialogA11y';
import { mockApi } from '@/services/mockApi';

interface ChatMessage {
  id: string;
  sender: 'bot' | 'user';
  text: string;
  actionHref?: string;
  actionLabel?: string;
  typing?: boolean;
}

export function AiAssistantWidget() {
  const { language, t } = useApp();
  const [open, setOpen] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [topHovered, setTopHovered] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const seqRef = useRef(0);
  const typingTimerRef = useRef<number | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);

  useDialogA11y(open, () => setOpen(false));

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 180);
    };
    const onOpenAssistant = () => {
      setOpen(true);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('dscc:open-ai-assistant', onOpenAssistant);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('dscc:open-ai-assistant', onOpenAssistant);
      if (typingTimerRef.current !== null) {
        window.clearInterval(typingTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const container = messagesContainerRef.current;
    if (container) {
      container.scrollTop = container.scrollHeight;
    }
  }, [messages, loading]);

  const streamBotReply = (botMsg: ChatMessage) => {
    if (typingTimerRef.current !== null) {
      window.clearInterval(typingTimerRef.current);
    }

    const fullText = botMsg.text;
    const id = botMsg.id;
    setIsTyping(true);
    setMessages((prev) => [...prev, { ...botMsg, text: '', typing: true }]);

    let index = 0;
    typingTimerRef.current = window.setInterval(() => {
      index = Math.min(fullText.length, index + 2);
      setMessages((prev) =>
        prev.map((msg) =>
          msg.id === id
            ? { ...msg, text: fullText.slice(0, index), typing: index < fullText.length }
            : msg
        )
      );

      if (index >= fullText.length && typingTimerRef.current !== null) {
        window.clearInterval(typingTimerRef.current);
        typingTimerRef.current = null;
        setIsTyping(false);
        window.requestAnimationFrame(() => inputRef.current?.focus());
      }
    }, 18);
  };

  const isExpanded = hovered || open;

  const scrollToTop = () => {
    setTopHovered(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const activeMessages: ChatMessage[] =
    messages.length > 0
      ? messages
      : [
          {
            id: 'greeting',
            sender: 'bot',
            text: t.assistant.greeting,
          },
        ];

  const sendQuery = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || loading || isTyping) return;

    seqRef.current += 1;
    const userMsg: ChatMessage = {
      id: `u-${seqRef.current}`,
      sender: 'user',
      text: trimmed,
    };

    setMessages((prev) =>
      prev.length === 0
        ? [{ id: 'greeting', sender: 'bot', text: t.assistant.greeting }, userMsg]
        : [...prev, userMsg]
    );
    setInput('');
    setLoading(true);

    try {
      const reply = await mockApi.askCityAssistant(trimmed, language);
      seqRef.current += 1;
      const botMsg: ChatMessage = {
        id: `b-${seqRef.current}`,
        sender: 'bot',
        text: reply.answer,
        actionHref: reply.actionHref,
        actionLabel: reply.actionLabel,
      };
      streamBotReply(botMsg);
    } catch {
      seqRef.current += 1;
      streamBotReply({
        id: `b-${seqRef.current}`,
        sender: 'bot',
        text:
          language === 'bn'
            ? 'দুঃখিত, এই মুহূর্তে স্বয়ংক্রিয় সহায়তা পাওয়া যাচ্ছে না। নাগরিক সেবা নির্দেশিকা দেখুন অথবা হেল্পলাইন ১৬১০৬-এ কল করুন।'
            : 'Sorry, automated guidance is temporarily unavailable. Please browse the Citizen Services directory or call Helpline 16106.',
        actionHref: '/citizen-services',
        actionLabel: language === 'bn' ? 'নাগরিক সেবা নির্দেশিকা' : 'Browse Citizen Services',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="no-print fixed inset-x-0 bottom-3 sm:inset-x-auto sm:bottom-5 sm:right-5 z-40 flex flex-col items-end gap-2.5 pointer-events-none">
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            transition={{ duration: 0.18 }}
            role="dialog"
            aria-modal="true"
            aria-label={t.assistant.title}
            className="pointer-events-auto fixed z-50 inset-x-3 bottom-[76px] sm:inset-x-auto sm:right-5 sm:bottom-[76px] sm:w-[380px] h-[min(520px,calc(100dvh-7.5rem))] bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden flex flex-col"
          >
            {/* Header */}
            <div className="bg-[#006A4E] text-white px-4 py-3 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold">{t.assistant.title}</h3>
                <p className="text-[11px] text-emerald-100">{t.assistant.subtitle}</p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg text-emerald-100 hover:text-white hover:bg-white/10 cursor-pointer transition-colors"
                aria-label={t.common.close}
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {/* Simulated AI Transparency Disclosure */}
            <div className="px-4 py-2 bg-[#ECFDF5] border-b border-emerald-200/80 text-[11px] text-[#006A4E] flex items-center gap-2">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>
                {language === 'bn'
                  ? 'সিটিজেন চার্টার-ভিত্তিক স্বয়ংক্রিয় সহায়তা · জরুরি প্রয়োজনে ১৬১০৬'
                  : 'Simulated charter guidance · Call 16106 for live support'}
              </span>
            </div>

            {/* Messages */}
            <div
              ref={messagesContainerRef}
              aria-live="polite"
              aria-relevant="additions"
              className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#F8FAFC]"
            >
              {activeMessages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col ${msg.sender === 'user' ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[85%] rounded-xl px-3.5 py-2.5 text-xs leading-relaxed ${
                      msg.sender === 'user'
                        ? 'bg-[#006A4E] text-white'
                        : 'bg-white border border-[#E2E8F0] text-[#111827]'
                    }`}
                  >
                    <p>
                      {msg.text}
                      {msg.typing && <span className="inline-block w-1 h-3 ml-1 align-middle bg-[#006A4E] animate-pulse" />}
                    </p>
                    {msg.actionHref && msg.actionLabel && !msg.typing && (
                      <Link
                        href={msg.actionHref}
                        onClick={() => setOpen(false)}
                        className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-[#006A4E] hover:underline"
                      >
                        <span>{msg.actionLabel}</span>
                        <ArrowRight className="w-3 h-3" />
                      </Link>
                    )}
                  </div>
                </div>
              ))}
              {loading && (
                <div className="flex items-center gap-1 text-xs text-[#4B5563] px-2">
                  <span>{language === 'bn' ? 'এআই লিখছে' : 'AI is typing'}</span>
                  <span className="inline-flex gap-0.5" aria-label={language === 'bn' ? 'উত্তর লেখা হচ্ছে' : 'Typing response'}>
                    <span className="w-1 h-1 rounded-full bg-[#006A4E] animate-bounce" />
                    <span className="w-1 h-1 rounded-full bg-[#006A4E] animate-bounce [animation-delay:150ms]" />
                    <span className="w-1 h-1 rounded-full bg-[#006A4E] animate-bounce [animation-delay:300ms]" />
                  </span>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Quick Suggestion Chips */}
            <div className="px-3.5 py-2.5 bg-white border-t border-[#E2E8F0] flex flex-wrap gap-2">
              {t.assistant.suggestions.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => sendQuery(chip)}
                  className="min-h-[32px] text-[10px] leading-tight px-2.5 py-1 rounded-md bg-[#F8FAFC] hover:bg-[#ECFDF5] text-[#4B5563] hover:text-[#006A4E] border border-[#E2E8F0] transition-colors cursor-pointer text-left max-w-full"
                >
                  {chip}
                </button>
              ))}
            </div>

            {/* Input */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendQuery(input);
              }}
              className="p-3 bg-white border-t border-[#E2E8F0] flex items-center gap-2"
            >
              <input
                ref={inputRef}
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                aria-label={t.assistant.placeholder}
                placeholder={t.assistant.placeholder}
                className="flex-1 min-h-[44px] text-xs px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#006A4E]"
              />
              <button
                type="submit"
                disabled={loading || isTyping || !input.trim()}
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center p-2 bg-[#006A4E] hover:bg-[#00523C] disabled:opacity-50 text-white rounded-lg transition-colors cursor-pointer"
                aria-label={language === 'bn' ? 'বার্তা পাঠান' : 'Send message'}
              >
                <Send className="w-4 h-4" aria-hidden="true" />
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Circular-to-Pill Animated Nagorik AI Launcher */}
      <motion.button
        type="button"
        onClick={() => setOpen(!open)}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        onFocus={() => setHovered(true)}
        onBlur={() => setHovered(false)}
        aria-label={t.assistant.title}
        aria-expanded={open}
        animate={{
          paddingLeft: isExpanded ? 16 : 13,
          paddingRight: isExpanded ? 18 : 13,
        }}
        transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1] }}
        className="pointer-events-auto h-12 inline-flex items-center justify-center rounded-full bg-[#006A4E] hover:bg-[#00523C] text-white shadow-lg border border-white/15 transition-colors cursor-pointer overflow-hidden"
      >
        <MessageSquareText className="w-5 h-5 text-emerald-200 shrink-0" aria-hidden="true" />
        <motion.span
          initial={false}
          animate={{
            width: isExpanded ? 'auto' : 0,
            opacity: isExpanded ? 1 : 0,
            marginLeft: isExpanded ? 8 : 0,
          }}
          transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1] }}
          className="text-sm font-semibold whitespace-nowrap overflow-hidden inline-block"
        >
          {t.assistant.title}
        </motion.span>
      </motion.button>

      {/* Circular-to-Pill Animated Back to Top Button (Visible Only After Scrolling) */}
      <AnimatePresence>
        {scrolled && (
          <motion.button
            key="back-to-top"
            type="button"
            onClick={scrollToTop}
            onMouseEnter={() => setTopHovered(true)}
            onMouseLeave={() => setTopHovered(false)}
            onFocus={() => setTopHovered(true)}
            onBlur={() => setTopHovered(false)}
            initial={{ opacity: 0, y: 12, scale: 0.88 }}
            animate={{
              opacity: 1,
              y: 0,
              scale: 1,
              paddingLeft: topHovered ? 16 : 14,
              paddingRight: topHovered ? 18 : 14,
            }}
            exit={{ opacity: 0, y: 12, scale: 0.88 }}
            whileTap={{ scale: 0.95 }}
            transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1] }}
            aria-label={language === 'bn' ? 'উপরে ফিরে যান' : 'Back to Top'}
            className="pointer-events-auto h-11 inline-flex items-center justify-center rounded-full bg-white text-[#006A4E] border border-[#E2E8F0] shadow-lg hover:bg-[#006A4E] hover:text-white hover:border-[#006A4E] focus-visible:bg-[#006A4E] focus-visible:text-white focus-visible:border-[#006A4E] transition-colors cursor-pointer overflow-hidden"
          >
            <ArrowUp className="w-4 h-4 shrink-0" aria-hidden="true" />
            <motion.span
              initial={false}
              animate={{
                width: topHovered ? 'auto' : 0,
                opacity: topHovered ? 1 : 0,
                marginLeft: topHovered ? 8 : 0,
              }}
              transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1] }}
              className="text-xs sm:text-sm font-semibold whitespace-nowrap overflow-hidden inline-block"
            >
              {language === 'bn' ? 'উপরে ফিরে যান' : 'Back to Top'}
            </motion.span>
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}
