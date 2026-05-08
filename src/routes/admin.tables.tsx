import { createFileRoute } from "@tanstack/react-router";
import { AdminLayout } from "@/components/admin/admin-layout";
import { useAuth } from "@/lib/auth-context";
import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Download, Printer, Loader2, FileDown } from "lucide-react";
import QRCode from "qrcode";
import { jsPDF } from "jspdf";
import { toast } from "sonner";

export const Route = createFileRoute("/admin/tables")({ component: () => <AdminLayout><Tables /></AdminLayout> });

function Tables() {
  const { roles } = useAuth();
  const restaurantId = roles.find((r) => r.role === "restaurant_admin")?.restaurant_id!;
  const qc = useQueryClient();
  const [qty, setQty] = useState(10);
  const [qrCache, setQrCache] = useState<Record<number, string>>({});

  const { data: rest } = useQuery({
    queryKey: ["rest-slug", restaurantId],
    queryFn: async () => (await supabase.from("restaurants").select("slug, nome").eq("id", restaurantId).single()).data,
  });

  const { data: tables = [] } = useQuery({
    queryKey: ["tables", restaurantId],
    queryFn: async () => (await supabase.from("tables").select("*").eq("restaurant_id", restaurantId).order("numero")).data ?? [],
  });

  const baseUrl = typeof window !== "undefined" ? window.location.origin : "";

  useEffect(() => {
    if (!rest?.slug) return;
    (async () => {
      const cache: Record<number, string> = {};
      for (const t of tables) {
        const url = `${baseUrl}/${rest.slug}/mesa/${(t as any).numero}`;
        cache[(t as any).numero] = await QRCode.toDataURL(url, { width: 300, margin: 1 });
      }
      setQrCache(cache);
    })();
  }, [tables, rest?.slug, baseUrl]);

  const generate = async () => {
    if (qty < 1) return;
    const existing = new Set(tables.map((t: any) => t.numero));
    const inserts = [];
    for (let i = 1; i <= qty; i++) if (!existing.has(i)) inserts.push({ restaurant_id: restaurantId, numero: i });
    if (inserts.length === 0) return toast.info("Mesas já existem");
    const { error } = await supabase.from("tables").insert(inserts);
    if (error) return toast.error(error.message);
    toast.success(`${inserts.length} mesas criadas`);
    qc.invalidateQueries({ queryKey: ["tables", restaurantId] });
  };
  const toggle = async (id: string, v: boolean) => {
    await supabase.from("tables").update({ ativo: v }).eq("id", id);
    qc.invalidateQueries({ queryKey: ["tables", restaurantId] });
  };
  const downloadPng = (n: number) => {
    const a = document.createElement("a"); a.href = qrCache[n]; a.download = `mesa-${n}.png`; a.click();
  };
  const downloadAllPdf = () => {
    const pdf = new jsPDF();
    tables.forEach((t: any, i) => {
      if (i > 0) pdf.addPage();
      pdf.setFontSize(20); pdf.text(rest?.nome ?? "", 105, 20, { align: "center" });
      pdf.setFontSize(40); pdf.text(`Mesa ${t.numero}`, 105, 40, { align: "center" });
      if (qrCache[t.numero]) pdf.addImage(qrCache[t.numero], "PNG", 55, 60, 100, 100);
      pdf.setFontSize(10); pdf.text("Escaneie para ver o cardápio", 105, 175, { align: "center" });
    });
    pdf.save("mesas-qrcodes.pdf");
  };

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-end gap-3 rounded-lg border bg-card p-4">
        <div>
          <label className="text-xs text-muted-foreground">Quantidade de mesas</label>
          <Input type="number" min={1} value={qty} onChange={(e) => setQty(Number(e.target.value))} className="w-32" />
        </div>
        <Button onClick={generate}>Gerar QR codes</Button>
        {tables.length > 0 && <Button variant="secondary" onClick={downloadAllPdf}><FileDown className="mr-1 h-4 w-4" /> Baixar PDF (todas)</Button>}
      </div>
      <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
        {tables.map((t: any) => (
          <div key={t.id} className="rounded-lg border bg-card p-4 text-center">
            <div className="font-bold text-lg">Mesa {t.numero}</div>
            {qrCache[t.numero] ? <img src={qrCache[t.numero]} className="mx-auto my-2 h-32 w-32" /> : <div className="my-2 h-32 w-32 mx-auto bg-muted" />}
            <div className="break-all text-[10px] text-muted-foreground">{baseUrl}/{rest?.slug}/mesa/{t.numero}</div>
            <div className="mt-2 flex items-center justify-between">
              <Switch checked={t.ativo} onCheckedChange={(v) => toggle(t.id, v)} />
              <div className="flex gap-1">
                <Button size="sm" variant="ghost" onClick={() => downloadPng(t.numero)}><Download className="h-4 w-4" /></Button>
                <Button size="sm" variant="ghost" onClick={() => window.print()}><Printer className="h-4 w-4" /></Button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
