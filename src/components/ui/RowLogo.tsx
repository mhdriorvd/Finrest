import { BankLogoMark, matchBankBrand } from "./BankLogos";
import { CategoryAvatar } from "./CategoryAvatar";

/**
 * The bank of a row, from the first of `banks` that names one, or else a category avatar. The two
 * differ in size, so both stand in a slot of one width.
 */
export function RowLogo({
  banks = [],
  name,
  type,
  icon,
}: {
  banks?: readonly string[];
  name: string;
  type: string;
  icon?: string | null;
}) {
  const bank = banks.map(matchBankBrand).find((match) => match !== null);
  return (
    <span className="flex w-10 shrink-0 justify-center">
      {bank ? (
        <BankLogoMark bankName={bank.name} size="xs" />
      ) : (
        <CategoryAvatar name={name} type={type} icon={icon} size="sm" />
      )}
    </span>
  );
}
