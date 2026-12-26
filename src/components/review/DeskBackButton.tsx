export interface DeskBackButtonProps {
  label?: string;
  onClick: () => void;
}

export function DeskBackButton(props: DeskBackButtonProps) {
  return (
    <button
      type="button"
      onClick={() => props.onClick()}
      class="group flex h-7 cursor-pointer items-center gap-1.5 rounded-md px-2 font-mono text-[16px] leading-none text-[#c7c1b6] transition hover:bg-white/[0.07] hover:text-[#fffdf9]"
    >
      <svg
        viewBox="0 0 24 24"
        class="h-[15px] w-[15px] shrink-0 stroke-current transition-transform group-hover:-translate-x-0.5"
        fill="none"
        stroke-width="2.1"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path d="M15 18l-6-6 6-6" />
      </svg>
      <span class="leading-none">{props.label ?? 'Desk'}</span>
    </button>
  );
}
