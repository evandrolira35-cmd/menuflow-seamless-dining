import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import { AdminLayout } from "@/components/admin/layout";
import { listTables, createTables, deleteTable, getMyRestaurant } from "@/lib/admin.functions";
import { Plus, Trash2, Download, QrCode as QrIcon, Printer } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/admin/mesas")({
  head: () => ({ meta: [{ title: "Mesas e QR Code — Restaurante" }] }),
  component: () => <AdminLayout><Page /></AdminLayout>,
});

function Page() {
  const qc = useQueryClient();
  const lFn = useServerFn(listTables);
  const cFn = useServerFn(createTables);
  const dFn = useServerFn(deleteTable);
  const rFn = useServerFn(getMyRestaurant);
  const { data } = useQuery({ queryKey: ["tables"], queryFn: () => lFn() });
  const { data: r } = useQuery({ queryKey: ["my-rest"], queryFn: () => rFn() });
  const [qty, setQty] = useState(1);
  const [showQr, setShowQr] = useState<number | null>(null);

  const baseUrl = typeof window !== "undefined" ? window.location.origin : "";
  const slug = r?.restaurant?.slug;

  return (
    <div className="p-8 max-w-7xl mx-auto">
      <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold">Mesas & QR Code</h1>
          <p className="text-sm text-muted-foreground mt-1">Cada mesa tem seu próprio QR code com link único.</p>
        </div>
        <div className="flex items-center gap-2">
          <input type="number" min={1} max={50} value={qty} onChange={(e) => setQty(Number(e.target.value))}
            className="w-20 px-3 py-2 rounded-lg border bg-card text-sm" />
          <button onClick={async () => { try { await cFn({ data: { quantidade: qty } }); toast.success("Mesas criadas"); qc.invalidateQueries({ queryKey: ["tables"] }); } catch (e: any) { toast.error(e.message); } }}
            className="inline-flex items-center gap-2 bg-primary text-primary-foreground px-4 py-2 rounded-lg font-semibold text-sm hover:bg-primary-hover">
            <Plus className="h-4 w-4" /> Criar mesas
          </button>
          <a href="/admin/mesas/imprimir" target="_blank" rel="noreferrer"
            className="inline-flex items-center gap-2 border px-4 py-2 rounded-lg font-medium text-sm hover:bg-muted">
            <Printer className="h-4 w-4" /> Imprimir todos
          </a>
        </div>
      </div>

      <div className="grid sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
        {(data?.tables ?? []).map((t: any) => (
          <div key={t.id} className="rounded-xl border bg-card p-4 text-center">
            <div className="text-xs text-muted-foreground">Mesa</div>
            <div className="text-3xl font-bold mt-1">{t.numero}</div>
            <div className="flex gap-1 mt-3">
              <button onClick={() => setShowQr(t.numero)}
                className="flex-1 inline-flex items-center justify-center gap-1 text-xs border rounded-lg py-1.5 hover:bg-muted">
                <QrIcon className="h-3.5 w-3.5" /> QR
              </button>
              <button onClick={async () => { if (confirm("Excluir mesa?")) { await dFn({ data: { id: t.id } }); qc.invalidateQueries({ queryKey: ["tables"] }); } }}
                className="border rounded-lg p-1.5 hover:bg-destructive-light text-destructive">
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ))}
        {(data?.tables?.length ?? 0) === 0 && <div className="col-span-full text-center text-muted-foreground py-12">Nenhuma mesa cadastrada.</div>}
      </div>

      {showQr !== null && slug && (
        <QrModal numero={showQr} url={`${baseUrl}/${slug}/mesa/${showQr}`} onClose={() => setShowQr(null)} />
      )}
    </div>
  );
}

function QrModal({ numero, url, onClose }: { numero: number; url: string; onClose: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (ref.current) QRCode.toCanvas(ref.current, url, { width: 320, margin: 2 });
  }, [url]);
  function download() {
    const dataUrl = ref.current?.toDataURL("image/png");
    if (!dataUrl) return;
    const a = document.createElement("a");
    a.href = dataUrl; a.download = `mesa-${numero}.png`; a.click();
  }
  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-card rounded-2xl p-8 text-center" onClick={(e) => e.stopPropagation()}>
        <h2 className="text-xl font-bold">Mesa {numero}</h2>
        <canvas ref={ref} className="mt-4 mx-auto" />
        <div className="mt-3 text-xs text-muted-foreground break-all max-w-xs mx-auto">{url}</div>
        <button onClick={download} className="mt-4 inline-flex items-center gap-2 bg-primary text-primary-foreground px-4 py-2 rounded-lg font-semibold text-sm">
          <Download className="h-4 w-4" /> Baixar PNG
        </button>
      </div>
    </div>
  );
}
