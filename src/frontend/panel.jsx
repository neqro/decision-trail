import React, { useEffect, useState } from "react";
import ForgeReconciler, { Stack, Text, Heading, Link, Lozenge, Spinner } from "@forge/react";
import { invoke } from "@forge/bridge";

const App = () => {
  const [data, setData] = useState(null);
  useEffect(() => { invoke("getDecisions").then(setData); }, []);
  if (!data) return <Spinner />;
  if (!data.decisions.length) return <Text>No recorded decisions yet. Ask the Decision Trail agent in Rovo chat.</Text>;
  return (
    <Stack space="space.200">
      {data.decisions.map((d, i) => (
        <Stack key={i} space="space.050">
          <Heading size="small">{d.statement}</Heading>
          {d.rationale && <Text>{d.rationale}</Text>}
          <Lozenge appearance="success">{new Date(d.recordedAt).toLocaleDateString()}</Lozenge>
          {d.evidenceUrls.map((u) => <Link key={u} href={u}>{u.split("/").pop() || u}</Link>)}
        </Stack>
      ))}
    </Stack>
  );
};
ForgeReconciler.render(<App />);
