/**
 * The Tools tab directory. Data only -- the matching screens are mapped in
 * `src/screens/tools/index.tsx`, keyed by the same ids.
 */
export const TOOL_SECTIONS = [
  {
    id: 'dosing',
    title: 'Dosing',
    tools: [
      { id: 'dose-volume', title: 'Dose volume', summary: 'Total mg and mL to draw up from weight, dose rate and concentration.' },
      { id: 'dilution', title: 'Dilution', summary: 'Stock and diluent volumes for a weaker working solution.' },
    ],
  },
  {
    id: 'fluids',
    title: 'Fluids & infusions',
    tools: [
      { id: 'fluid-plan', title: 'Fluid plan', summary: 'Maintenance, dehydration deficit and ongoing losses as mL/hr.' },
      { id: 'drip-rate', title: 'Drip rate', summary: 'mL/hr to drops per minute for macro and micro giving sets.' },
      { id: 'cri-syringe', title: 'CRI: syringe driver', summary: 'Pump rate in mL/hr from a dose rate and drug concentration.' },
      { id: 'cri-bag', title: 'CRI: fluid bag', summary: 'Drug to add to a bag so the fluid rate delivers the dose.' },
      { id: 'dextrose', title: 'Dextrose supplementation', summary: 'Stock volume to bring a bag to a target percentage.' },
    ],
  },
  {
    id: 'critical',
    title: 'Critical care',
    tools: [
      { id: 'transfusion', title: 'Whole blood transfusion', summary: 'Volume to raise PCV, from the species blood volume.' },
      { id: 'blood-sample', title: 'Safe blood sample', summary: 'Maximum diagnostic draw at 1% of body weight.' },
    ],
  },
  {
    id: 'metabolic',
    title: 'Metabolic scaling & units',
    tools: [
      { id: 'energy', title: 'Energy requirement', summary: 'Minimum energy cost from body weight and animal group.' },
      { id: 'dose-scaling', title: 'Allometric dose scaling', summary: 'Extrapolate a per-kg dose between species by metabolic rate.' },
      { id: 'units', title: 'Unit conversion', summary: 'Weight, volume, pressure and temperature.' },
    ],
  },
] as const;

export type ToolId = (typeof TOOL_SECTIONS)[number]['tools'][number]['id'];

export interface ToolMeta {
  id: ToolId;
  title: string;
  summary: string;
}

/* The explicit return type stops TypeScript inferring a union of each
   section's own tuple type, which it cannot flatten. */
export const TOOLS: readonly ToolMeta[] = TOOL_SECTIONS.flatMap((s): readonly ToolMeta[] => s.tools);

export function findTool(id: string | undefined): ToolMeta | undefined {
  return TOOLS.find((t) => t.id === id);
}
