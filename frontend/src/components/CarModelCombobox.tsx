import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Check, Search, X } from 'lucide-react';
import {
  CAR_BRANDS,
  CATEGORY_LABELS,
  searchCarModels,
  type CarModelOption,
} from '@/config/carModels';
import type { VehicleCategoryKey } from '@/services/api';

interface CarModelComboboxProps {
  value: string;
  onChange: (value: string) => void;
  onSelectModel?: (option: CarModelOption) => void;
  preferredCategory?: VehicleCategoryKey;
  label?: string;
  placeholder?: string;
  helperText?: string;
  inputId?: string;
}

export const CarModelCombobox: React.FC<CarModelComboboxProps> = ({
  value,
  onChange,
  onSelectModel,
  preferredCategory,
  label = 'Vehicle Model',
  placeholder = 'Type brand or model (e.g., Tata Nexon, Swift, Creta, BMW X1)',
  helperText,
  inputId,
}) => {
  const autoId = useId();
  const resolvedInputId = inputId ?? `car-model-${autoId}`;
  const listboxId = `${resolvedInputId}-listbox`;

  const containerRef = useRef<HTMLDivElement | null>(null);
  const [open, setOpen] = useState(false);
  const [brandFilter, setBrandFilter] = useState<string | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  const results = useMemo(
    () => searchCarModels(value, brandFilter, preferredCategory),
    [value, brandFilter, preferredCategory],
  );

  useEffect(() => {
    setActiveIndex(0);
  }, [value, brandFilter]);

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const selectOption = (option: CarModelOption) => {
    onChange(option.label);
    onSelectModel?.(option);
    setBrandFilter(null);
    setOpen(false);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (!open && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
      setOpen(true);
      return;
    }
    if (event.key === 'Escape') {
      setOpen(false);
      return;
    }
    if (!open || results.length === 0) return;

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((prev) => (prev + 1) % results.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((prev) => (prev - 1 + results.length) % results.length);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const picked = results[activeIndex] ?? results[0];
      if (picked) selectOption(picked);
    }
  };

  return (
    <div ref={containerRef} style={{ position: 'relative' }}>
      <label htmlFor={resolvedInputId} style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: 5 }}>
        {label}
      </label>

      <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
        <Search
          size={16}
          aria-hidden="true"
          style={{ position: 'absolute', left: 12, color: '#666', pointerEvents: 'none' }}
        />
        <input
          id={resolvedInputId}
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-controls={listboxId}
          aria-autocomplete="list"
          autoComplete="off"
          value={value}
          placeholder={placeholder}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            onChange(e.target.value);
            if (brandFilter && e.target.value.trim().length > 0) {
              setBrandFilter(null);
            }
            setOpen(true);
          }}
          onKeyDown={handleKeyDown}
          style={{
            width: '100%',
            minHeight: 44,
            padding: '8px 36px 8px 36px',
            border: open ? '2px solid #111' : '1px solid #ccc',
            background: '#fff',
            fontSize: '0.9rem',
            outline: 'none',
          }}
        />
        {value && (
          <button
            type="button"
            aria-label="Clear car model"
            onMouseDown={(e) => {
              e.preventDefault();
              onChange('');
              setBrandFilter(null);
              setOpen(true);
            }}
            style={{
              position: 'absolute',
              right: 8,
              width: 28,
              height: 28,
              border: 0,
              background: 'transparent',
              color: '#555',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <X size={15} />
          </button>
        )}
      </div>

      {/* Quick Brand Filter Pills */}
      <div
        style={{
          display: 'flex',
          gap: 6,
          overflowX: 'auto',
          padding: '8px 0 2px',
          scrollbarWidth: 'thin',
        }}
      >
        <button
          type="button"
          onMouseDown={(e) => {
            e.preventDefault();
            setBrandFilter(null);
            setOpen(true);
          }}
          style={{
            flex: '0 0 auto',
            padding: '4px 10px',
            fontSize: '0.73rem',
            fontWeight: 700,
            border: brandFilter === null ? '1px solid #111' : '1px solid #d4d4d4',
            background: brandFilter === null ? '#111' : '#fff',
            color: brandFilter === null ? '#fff' : '#333',
            cursor: 'pointer',
          }}
        >
          All
        </button>
        {CAR_BRANDS.map((brand) => {
          const active = brandFilter === brand;
          return (
            <button
              key={brand}
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                setBrandFilter(active ? null : brand);
                onChange('');
                setOpen(true);
              }}
              style={{
                flex: '0 0 auto',
                padding: '4px 10px',
                fontSize: '0.73rem',
                fontWeight: 700,
                border: active ? '1px solid #111' : '1px solid #d4d4d4',
                background: active ? '#111' : '#fff',
                color: active ? '#fff' : '#333',
                cursor: 'pointer',
              }}
            >
              {brand}
            </button>
          );
        })}
      </div>

      {helperText && (
        <div style={{ fontSize: '0.75rem', color: '#555', marginTop: 4 }}>{helperText}</div>
      )}

      {open && (
        <div
          id={listboxId}
          role="listbox"
          aria-label="Matching car models"
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: 'calc(44px + 28px)',
            zIndex: 40,
            maxHeight: 260,
            overflowY: 'auto',
            background: '#fff',
            border: '2px solid #111',
            boxShadow: '0 10px 28px rgba(0,0,0,0.14)',
          }}
        >
          {results.length > 0 ? (
            results.map((option, idx) => {
              const isSelected = value.trim().toLowerCase() === option.label.toLowerCase();
              const isHighlighted = idx === activeIndex;
              return (
                <button
                  key={option.label}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onMouseEnter={() => setActiveIndex(idx)}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    selectOption(option);
                  }}
                  style={{
                    width: '100%',
                    minHeight: 42,
                    padding: '9px 12px',
                    border: 0,
                    borderBottom: '1px solid #efefef',
                    background: isHighlighted ? '#f5f5f5' : '#fff',
                    color: '#111',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                    textAlign: 'left',
                    cursor: 'pointer',
                  }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.86rem', fontWeight: isSelected ? 800 : 600 }}>
                    {isSelected && <Check size={14} />}
                    {option.label}
                  </span>
                  <span
                    style={{
                      fontSize: '0.7rem',
                      fontWeight: 700,
                      padding: '2px 7px',
                      border: '1px solid #d4d4d4',
                      background: '#fafafa',
                      color: '#444',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {CATEGORY_LABELS[option.category]}
                  </span>
                </button>
              );
            })
          ) : (
            <button
              type="button"
              role="option"
              aria-selected={false}
              onMouseDown={(e) => {
                e.preventDefault();
                setOpen(false);
              }}
              style={{
                width: '100%',
                minHeight: 44,
                padding: '10px 12px',
                border: 0,
                background: '#fff',
                color: '#111',
                textAlign: 'left',
                fontSize: '0.84rem',
                cursor: 'pointer',
              }}
            >
              Use custom car model: <strong>&ldquo;{value.trim()}&rdquo;</strong>
            </button>
          )}
        </div>
      )}
    </div>
  );
};
