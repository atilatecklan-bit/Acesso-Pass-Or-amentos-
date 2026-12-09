import Link from "next/link";
import ModeloContratoForm from "@/components/ModeloContrato";
import { exigirUsuario } from "@/lib/auth";
import { lerModelo } from "@/lib/repo-contratos";

export const metadata = { title: "Modelo do contrato" };
export const dynamic = "force-dynamic";

export default async function Modelo() {
  await exigirUsuario(true);
  return (
    <>
      <div className="topo">
        <div>
          <h1>Modelo do contrato</h1>
          <p>Dados da Acesso Pass e as cláusulas que todo contrato novo recebe. Contratos já gerados não mudam.</p>
        </div>
        <Link className="btn" href="/contratos">← Contratos</Link>
      </div>
      <ModeloContratoForm inicial={await lerModelo()} />
    </>
  );
}
