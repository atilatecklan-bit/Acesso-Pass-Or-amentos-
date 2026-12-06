import Link from "next/link";
import EquipamentosAdmin from "@/components/EquipamentosAdmin";
import { exigirUsuario } from "@/lib/auth";
import { lerEquipamentos } from "@/lib/seed-eventos";

export const metadata = { title: "Equipamentos" };

export default async function Equipamentos() {
  const u = await exigirUsuario();
  return (
    <>
      <div className="topo">
        <div>
          <h1>Equipamentos</h1>
          <p>Catálogo e regras de quantidade. Todo checklist novo é montado a partir daqui, pelo número de catracas.</p>
        </div>
        <Link className="btn" href="/eventos">← Eventos</Link>
      </div>
      <EquipamentosAdmin inicial={await lerEquipamentos()} admin={u.papel === "admin"} />
    </>
  );
}
