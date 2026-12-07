import Link from "next/link";
import { eq } from "drizzle-orm";
import { Panel } from "@/components/ui/Panel";
import { Catatan } from "@/components/ui/Umpan";
import { invitation, organization, user } from "@/db/schema";
import { db } from "@/server/db";
import { TEKS } from "@/messages/id";
import { FormUndangan } from "./formulir";

/**
 * M2 Terima undangan guru (tautan /undangan/<id> dari undangGuru). Undangan berlaku 7 hari.
 * Bila tautan tidak ada, sudah dipakai, atau lewat 7 hari, layar menjelaskan keadaannya dan
 * menyuruh minta undangan baru ke admin lembaga.
 */
export default async function HalamanUndangan({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;

  const [undangan] = await db
    .select({
      id: invitation.id,
      email: invitation.email,
      status: invitation.status,
      expiresAt: invitation.expiresAt,
      organizationId: invitation.organizationId,
      inviterId: invitation.inviterId,
    })
    .from(invitation)
    .where(eq(invitation.id, token));

  if (!undangan) return <TidakBerlaku pesan={TEKS.undanganLayar.tidakDitemukan} />;
  if (undangan.status !== "pending") return <TidakBerlaku pesan={TEKS.undanganLayar.sudahDipakai} />;
  if (undangan.expiresAt.getTime() < Date.now()) return <TidakBerlaku pesan={TEKS.undanganLayar.kedaluwarsa} />;

  const [lembaga] = await db
    .select({ nama: organization.name })
    .from(organization)
    .where(eq(organization.id, undangan.organizationId));
  const [pengundang] = await db.select({ nama: user.name }).from(user).where(eq(user.id, undangan.inviterId));

  return (
    <div className="w-full max-w-sm">
      <FormUndangan
        undanganId={undangan.id}
        email={undangan.email}
        pengundang={pengundang?.nama ?? ""}
        lembaga={lembaga?.nama ?? ""}
      />
    </div>
  );
}

function TidakBerlaku({ pesan }: { pesan: string }) {
  return (
    <div className="w-full max-w-sm">
      <Panel>
        <h1 className="text-judul-hp font-bold text-map">{TEKS.undanganLayar.tidakBerlaku}</h1>
        <Catatan ragam="bahaya">{pesan}</Catatan>
        <Link href="/masuk" className="text-pita underline underline-offset-4 hover:text-map">
          {TEKS.undanganLayar.keMasuk}
        </Link>
      </Panel>
    </div>
  );
}
