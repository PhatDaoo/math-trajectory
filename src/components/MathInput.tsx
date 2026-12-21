import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import 'mathlive';
import type { MathfieldElement } from 'mathlive';

export interface MathInputHandle {
  focus: () => void;
  insertLatex: (latex: string) => void;
  backspace: () => void;
  clear: () => void;
}

interface MathInputProps {
  value: string;
  onChange: (latex: string) => void;
  onEnter?: () => void;
  onHistoryPrev?: () => void;
  onHistoryNext?: () => void;
  placeholder?: string;
  disabled?: boolean;
  ariaLabel?: string;
}

export const MathInput = forwardRef<MathInputHandle, MathInputProps>(
  (
    {
      value,
      onChange,
      onEnter,
      onHistoryPrev,
      onHistoryNext,
      placeholder = 'Nhập hàm số (gõ / để tạo phân số, sqrt để tạo căn...)',
      disabled = false,
      ariaLabel = 'Ô nhập hàm số toán học chuẩn sách giáo khoa',
    },
    ref,
  ) => {
    const mfRef = useRef<MathfieldElement | null>(null);
    const callbacksRef = useRef({ onChange, onEnter, onHistoryPrev, onHistoryNext });
    callbacksRef.current = { onChange, onEnter, onHistoryPrev, onHistoryNext };

    useImperativeHandle(ref, () => ({
      focus: () => {
        mfRef.current?.focus();
      },
      insertLatex: (latex: string) => {
        const mf = mfRef.current;
        if (!mf) return;
        mf.focus();
        mf.executeCommand(['insert', latex, { focus: true, feedback: false }]);
        callbacksRef.current.onChange(mf.value);
      },
      backspace: () => {
        const mf = mfRef.current;
        if (!mf) return;
        mf.focus();
        mf.executeCommand('deleteBackward');
        callbacksRef.current.onChange(mf.value);
      },
      clear: () => {
        const mf = mfRef.current;
        if (!mf) return;
        mf.value = '';
        mf.focus();
        callbacksRef.current.onChange('');
      },
    }));

    // Configure MathLive element once on mount
    useEffect(() => {
      const mf = mfRef.current;
      if (!mf) return;

      mf.mathVirtualKeyboardPolicy = 'manual';
      mf.smartFence = true;
      mf.smartSuperscript = true;
      mf.removeExtraneousParentheses = false;
      mf.inlineShortcuts = {
        ...mf.inlineShortcuts,
        pi: '\\pi',
        sqrt: '\\sqrt{#@}',
        cbrt: '\\sqrt[3]{#@}',
        abs: '\\left|#@\\right|',
        sin: '\\sin\\left(#@\\right)',
        cos: '\\cos\\left(#@\\right)',
        tan: '\\tan\\left(#@\\right)',
        exp: 'e^{#@}',
        ln: '\\ln\\left(#@\\right)',
        log: '\\log\\left(#@\\right)',
      };

      const handleInput = () => {
        callbacksRef.current.onChange(mf.value);
      };

      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Enter' && !e.shiftKey) {
          e.preventDefault();
          callbacksRef.current.onEnter?.();
        } else if (e.key === 'ArrowUp' && (e.ctrlKey || e.altKey)) {
          e.preventDefault();
          callbacksRef.current.onHistoryPrev?.();
        } else if (e.key === 'ArrowDown' && (e.ctrlKey || e.altKey)) {
          e.preventDefault();
          callbacksRef.current.onHistoryNext?.();
        }
      };

      mf.addEventListener('input', handleInput);
      mf.addEventListener('keydown', handleKeyDown);
      return () => {
        mf.removeEventListener('input', handleInput);
        mf.removeEventListener('keydown', handleKeyDown);
      };
    }, []);

    // Sync external value changes (e.g. level reset, template click, history recall)
    useEffect(() => {
      const mf = mfRef.current;
      if (!mf) return;
      if (mf.value !== value) {
        mf.value = value;
      }
    }, [value]);

    return (
      <math-field
        ref={mfRef}
        aria-label={ariaLabel}
        math-virtual-keyboard-policy="manual"
        placeholder={placeholder}
        readonly={disabled || undefined}
        className="math-textbook-field"
      />
    );
  },
);

MathInput.displayName = 'MathInput';
