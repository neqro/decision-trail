import React, { useEffect, useState } from "react";
import ForgeReconciler, { Stack, Inline, Text, Heading, Link, Lozenge, Spinner, Button, SectionMessage, Strong } from "@forge/react";
import { invoke } from "@forge/bridge";

const day = (d) => (d ? new Date(d).toLocaleDateString() : "");
const ROLE = { approval: ["success", "Approved"], rejection: ["removed", "Rejected"] };
const label = (u) => u.split("/").pop() || u;
const clean = (t) => (t || "").replace(/^\s*(we\s+)?decided\s*[:\-–]\s*/i, "").replace(/^\s*decision\s*[:\-–]\s*/i, "").replace(/^./, (c) => c.toUpperCase());

const Recorded = ({ d, onRemove, busy }) => (
  <Stack space="space.075">
    <Inline space="space.100" alignBlock="center">
      <Lozenge appearance="success">Recorded</Lozenge>
      <Text size="small">{day(d.recordedAt)}{d.decidedBy ? ` · decided by ${d.decidedBy}` : ""}</Text>
    </Inline>
    <Heading size="small">{clean(d.statement)}</Heading>
    {d.rationale && <Text>Why: {d.rationale}</Text>}
    {d.evidenceUrls?.length > 0 && (
      <Inline space="space.100">
        <Text size="small">Evidence:</Text>
        {d.evidenceUrls.map((u) => <Link key={u} href={u}>{label(u)}</Link>)}
      </Inline>
    )}
    <Inline>
      <Button appearance="subtle" spacing="compact" isDisabled={busy} onClick={onRemove}>Remove</Button>
    </Inline>
  </Stack>
);

const Found = ({ d, onRecord, busy }) => (
  <Stack space="space.075">
    <Inline space="space.100" alignBlock="center">
      <Lozenge appearance="inprogress">Found</Lozenge>
      <Text size="small">{d.author || "unknown"} · {day(d.date)}</Text>
    </Inline>
    <Text><Strong>{clean(d.statement)}</Strong></Text>
    {d.supporting.map((s, i) => (
      <Inline key={i} space="space.100" alignBlock="center">
        <Lozenge appearance={(ROLE[s.role] || ["default"])[0]}>{(ROLE[s.role] || ["default", s.role])[1]}</Lozenge>
        <Text size="small">"{s.quote}"</Text>
      </Inline>
    ))}
    {d.earlierStatements?.length > 0 && (
      <SectionMessage appearance="warning" title="Earlier statements on this item">
        {d.earlierStatements.map((s, i) => <Text key={i} size="small">"{s.quote}" ({day(s.date)})</Text>)}
      </SectionMessage>
    )}
    <Inline>
      <Button appearance="primary" isDisabled={busy} onClick={onRecord}>Record this decision</Button>
    </Inline>
  </Stack>
);

const App = () => {
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(false);
  const load = () => invoke("getDecisions").then(setData);
  useEffect(() => { load(); }, []);
  if (!data) return <Spinner label="Looking for decisions" />;
  const record = async (d) => { setBusy(true); await invoke("recordFound", { decision: d }); await load(); setBusy(false); };
  const remove = async (d) => { setBusy(true); await invoke("removeRecorded", { recordedAt: d.recordedAt }); await load(); setBusy(false); };
  const empty = !data.decisions.length && !data.found.length;
  return (
    <Stack space="space.300">
      {empty && <Text>No decisions on this work item yet. Ask the Decision Trail agent in Rovo chat what was decided.</Text>}
      {data.decisions.length > 0 && (
        <Stack space="space.200">
          {data.decisions.map((d, i) => <Recorded key={i} d={d} busy={busy} onRemove={() => remove(d)} />)}
        </Stack>
      )}
      {data.found.length > 0 && (
        <Stack space="space.200">
          <Heading size="xsmall">Not recorded yet</Heading>
          {data.found.map((d, i) => <Found key={i} d={d} busy={busy} onRecord={() => record(d)} />)}
        </Stack>
      )}
      {data.notes?.length > 0 && <Text size="small">Some sources could not be read, so this may be incomplete.</Text>}
    </Stack>
  );
};
ForgeReconciler.render(<App />);
