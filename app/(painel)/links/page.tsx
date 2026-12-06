import CentralLinks from "@/components/CentralLinks";
import { exigirUsuario } from "@/lib/auth";
import { listarLinks } from "@/lib/repo-eventos";

export const metadata = { title: "Links e programas" };

export default async function Links() {
  const u = await exigirUsuario();
  return (
    <>
      <div className="topo">
        <div>
          <h1>Links e programas</h1>
          <p>Tudo que a equipe usa no evento num lugar só: sistemas, PDV, leitor de QR, apps e arquivos para baixar, com todas as versões guardadas.</p>
        </div>
      </div>
      <CentralLinks itens={await listarLinks()} admin={u.papel === "admin"} />
    </>
  );
}
