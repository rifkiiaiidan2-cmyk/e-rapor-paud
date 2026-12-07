import { FormMasuk } from "./formulir";

/** M1 Masuk (resep DESIGN.md 7.7). Panel di tengah, ditambah jalan masuk untuk PAUD baru. */
export default function HalamanMasuk() {
  return (
    <div className="flex w-full max-w-sm flex-col gap-4">
      <FormMasuk />
    </div>
  );
}
