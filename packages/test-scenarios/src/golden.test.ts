import { describe, expect, it } from "vitest";
import { InstrumentSpecSchema } from "@heat/instrument-schema";
import type { LocalConfig } from "@heat/output-schema";
import { canonicalize, runAssessment } from "@heat/assessment-engine";
import { SCENARIOS, findOption } from "./scenarios.js";
import instrumentJson from "../../../instruments/core/0.1.0-pilot/core.json";
import localConfigJson from "../../../configs/demo-coc/local-config.json";

const instrument = InstrumentSpecSchema.parse(instrumentJson);
const localConfig = localConfigJson as LocalConfig;

describe("golden scenarios", () => {
  for (const scenario of SCENARIOS) {
    it(scenario.id, () => {
      const payload = runAssessment(scenario.build(), instrument, localConfig);

      expect(payload.immediateAction.value).toBe(scenario.expect.immediateAction.value);
      expect(payload.immediateAction.status).toBe(scenario.expect.immediateAction.status);
      expect(payload.chronicity.value).toBe(scenario.expect.chronicityValue);
      expect(payload.housingSupportNeed.value).toBe(scenario.expect.supportNeedValue);
      expect(payload.completeness.level).toBe(scenario.expect.completenessLevel);
      expect(payload.humanReviewRequired).toBe(true);

      for (const d of scenario.expect.discussionContains ?? []) {
        const opt = findOption(payload.interventionDiscussion, d.projectType);
        expect(opt, `expected option ${d.projectType}`).toBeDefined();
        expect(opt!.disposition).toBe(d.disposition);
      }
      for (const p of scenario.expect.discussionExcludes ?? []) {
        expect(findOption(payload.interventionDiscussion, p)).toBeUndefined();
      }
      for (const p of scenario.expect.suppressedContains ?? []) {
        expect(payload.interventionDiscussion.suppressed.map((s) => s.projectType)).toContain(p);
      }
      for (const r of scenario.expect.contradictionResolutions ?? []) {
        expect(payload.chronicity.contradictions.map((c) => c.resolution)).toContain(r);
      }

      // Audit invariant: every trace entry resolves to a rule ID.
      for (const entry of payload.reasoningTrace) {
        expect(entry.ruleId.length).toBeGreaterThan(0);
        expect(entry.statement.length).toBeGreaterThan(0);
      }
    });
  }

  it("is byte-identical across repeated runs (determinism)", () => {
    for (const scenario of SCENARIOS) {
      const a = canonicalize(runAssessment(scenario.build(), instrument, localConfig));
      const b = canonicalize(runAssessment(scenario.build(), instrument, localConfig));
      expect(a).toBe(b);
    }
  });

  it("never outputs a numeric priority value (spec v4 §7.5)", () => {
    for (const scenario of SCENARIOS) {
      const serialized = canonicalize(runAssessment(scenario.build(), instrument, localConfig));
      expect(serialized).not.toMatch(/priority/i);
      expect(serialized).not.toMatch(/"score"/i);
    }
  });
});
