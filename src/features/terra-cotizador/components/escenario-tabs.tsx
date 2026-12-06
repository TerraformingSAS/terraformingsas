import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { EscenarioCotizacion } from "../lib/escenarios";

export function EscenarioTabs({
  value,
  onChange,
}: {
  value: EscenarioCotizacion;
  onChange: (v: EscenarioCotizacion) => void;
}) {
  return (
    <Tabs value={value} onValueChange={(v) => onChange(v as EscenarioCotizacion)}>
      <TabsList aria-label="Escenario de cotización" className="grid h-auto w-full grid-cols-2">
        <TabsTrigger value="A" className="whitespace-normal">
          Escenario A
        </TabsTrigger>
        <TabsTrigger value="B" className="whitespace-normal">
          Escenario B
        </TabsTrigger>
      </TabsList>
      <TabsContent value="A" className="text-xs text-muted-foreground">
        Condiciones actuales del cotizador.
      </TabsContent>
      <TabsContent value="B" className="text-xs text-muted-foreground">
        Cuota inicial y mensualidad fija; saldo a la entrega.
      </TabsContent>
    </Tabs>
  );
}
