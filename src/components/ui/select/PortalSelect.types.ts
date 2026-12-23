export type PortalSelectOption = {
  value: string;
  label: string;
  state?: string;
};

export type PortalSelectProps = {
  id?: string;
  value: string;
  options: PortalSelectOption[];
  onChange: (value: string) => void;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
  ariaLabel: string;
  className?: string;
};
