import type {Breakdown} from '@/lib/meridian-assistant-breakdown';
import styles from './pilot.module.css';
export default function AssistantBreakdown({data}:{data:Breakdown}){
 return <details className={styles.assistantBreakdown}><summary>Full breakdown · why, evidence and next steps</summary><dl><div><dt>Why this matters</dt><dd>{data.why}</dd></div><div><dt>Verified recorded evidence</dt><dd><ul>{data.evidence.map((v,i)=><li key={i}>{v}</li>)}</ul></dd></div><div><dt>Limits and risks</dt><dd><ul>{data.limits.map(v=><li key={v}>{v}</li>)}</ul></dd></div>{data.missing.length>0&&<div><dt>What is still missing</dt><dd><ul>{data.missing.map(v=><li key={v}>{v}</li>)}</ul></dd></div>}<div><dt>Specific next step</dt><dd>{data.next}</dd></div><div><dt>What Meridian can do now</dt><dd>{data.can}</dd></div><div><dt>Requires separate approval / not enabled</dt><dd>{data.cannot}</dd></div></dl></details>
}
