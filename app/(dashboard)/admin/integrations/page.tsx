import { PageHeader } from "@/components/ui/misc";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, Thead, Tbody, Tr, Th, Td } from "@/components/ui/table";
import { Globe2 } from "lucide-react";

const integrations = [
  { name: "NID Wallet (NIDW)", endpoint: "https://nidw.gov.bd", calls24h: 142_300, p99: 240, status: "healthy" },
  { name: "BRTA API", endpoint: "https://brta.gov.bd", calls24h: 28_900, p99: 410, status: "healthy" },
  { name: "bKash Merchant", endpoint: "https://api.bkash.com", calls24h: 84_200, p99: 320, status: "healthy" },
  { name: "Nagad Merchant", endpoint: "https://api.nagad.com.bd", calls24h: 41_500, p99: 290, status: "healthy" },
  { name: "Rocket Merchant", endpoint: "https://api.rocket.com.bd", calls24h: 18_700, p99: 980, status: "degraded" },
  { name: "BPC Pricing", endpoint: "https://bpc.gov.bd/api", calls24h: 1_200, p99: 180, status: "healthy" },
  { name: "Land Records (a2i)", endpoint: "https://a2i.gov.bd", calls24h: 4_400, p99: 540, status: "healthy" },
  { name: "Marine Fisheries", endpoint: "https://mof.gov.bd", calls24h: 880, p99: 320, status: "healthy" },
  { name: "SMSC", endpoint: "smpp://smsc.partner", calls24h: 320_000, p99: 95, status: "healthy" },
  { name: "RedX Courier", endpoint: "https://redx.com.bd", calls24h: 7_200, p99: 480, status: "healthy" },
  { name: "Pathao Courier", endpoint: "https://pathao.com", calls24h: 4_100, p99: 510, status: "healthy" },
  { name: "Tanker GPS provider", endpoint: "mqtt://gps.partner", calls24h: 2_400_000, p99: 60, status: "healthy" },
];

export default function IntegrationsPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Integrations"
        subtitle="External system connectors — health, traffic, latency."
        breadcrumbs={[{ label: "Admin", href: "/admin" }, { label: "Integrations" }]}
      />
      <Card>
        <CardContent>
          <Table>
            <Thead>
              <Tr><Th>System</Th><Th>Endpoint</Th><Th>Calls (24h)</Th><Th>p99 (ms)</Th><Th>Status</Th></Tr>
            </Thead>
            <Tbody>
              {integrations.map((i) => (
                <Tr key={i.name}>
                  <Td>
                    <div className="flex items-center gap-2 font-medium">
                      <Globe2 className="h-4 w-4 text-slate-400" />
                      {i.name}
                    </div>
                  </Td>
                  <Td className="font-mono text-xs text-slate-500">{i.endpoint}</Td>
                  <Td>{i.calls24h.toLocaleString()}</Td>
                  <Td>{i.p99}</Td>
                  <Td>
                    <Badge tone={i.status === "healthy" ? "green" : "amber"}>{i.status}</Badge>
                  </Td>
                </Tr>
              ))}
            </Tbody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
