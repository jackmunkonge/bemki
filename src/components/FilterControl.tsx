'use client';
import { SegmentedControl } from '@mantine/core';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';

/** A segmented filter kept in the URL, so filtered views can be linked to. */
export function FilterControl({ param, value, options }: { param: string; value: string; options: { value: string; label: string }[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  return (
    <SegmentedControl
      value={value}
      data={options}
      size="sm"
      radius="md"
      onChange={(v) => {
        const next = new URLSearchParams(params.toString());
        if (v === options[0].value) next.delete(param);
        else next.set(param, v);
        const qs = next.toString();
        router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
      }}
      styles={{ root: { background: 'var(--bemki-sunken)' } }}
    />
  );
}
