'use client';

import { SelectDropdownField } from '@/components/admin/schedule/general/SelectDropdownField';
import { useCardinals } from '@/hooks/queries/useCardinalsQuery';

interface CardinalSelectFieldProps {
  /** 아직 고르지 않았으면 null */
  value: number | null;
  onChange: (cardinal: number) => void;
}

/** 일정·세션 생성과 세션 수정의 기수 선택 (PC 모달·모바일 페이지 공용) */
function CardinalSelectField({ value, onChange }: CardinalSelectFieldProps) {
  const { data: cardinals, isError } = useCardinals();

  const getOptions = () => {
    if (!cardinals) {
      const label = isError ? '불러오기 실패' : '불러오는 중';
      return [{ key: 'unavailable', label, disabled: true, onSelect: () => {} }];
    }
    if (cardinals.length === 0) {
      return [{ key: 'empty', label: '기수 없음', disabled: true, onSelect: () => {} }];
    }
    return [...cardinals]
      .sort((a, b) => b.cardinalNumber - a.cardinalNumber)
      .map((c) => ({
        key: String(c.id),
        label: `${c.cardinalNumber}기`,
        onSelect: () => onChange(c.cardinalNumber),
      }));
  };

  return (
    <SelectDropdownField
      label="기수"
      value={value !== null ? `${value}기` : '선택'}
      options={getOptions()}
    />
  );
}

export { CardinalSelectField, type CardinalSelectFieldProps };
