import type { ComponentType } from 'react';

import type { ToolId } from '@/features/tools/registry';

import { BloodSampleTool, TransfusionTool } from './CriticalTools';
import { DilutionTool, DoseVolumeTool } from './DosingTools';
import { CriBagTool, CriSyringeTool, DextroseTool, DripRateTool, FluidPlanTool } from './FluidTools';
import { DoseScalingTool, EnergyTool, UnitsTool } from './MetabolicTools';

/**
 * Screen for each tool id. Typed as a complete Record, so adding a tool to the
 * registry without a screen here is a compile error, not a blank page.
 */
export const TOOL_SCREENS: Record<ToolId, ComponentType> = {
  'dose-volume': DoseVolumeTool,
  dilution: DilutionTool,
  'fluid-plan': FluidPlanTool,
  'drip-rate': DripRateTool,
  'cri-syringe': CriSyringeTool,
  'cri-bag': CriBagTool,
  dextrose: DextroseTool,
  transfusion: TransfusionTool,
  'blood-sample': BloodSampleTool,
  energy: EnergyTool,
  'dose-scaling': DoseScalingTool,
  units: UnitsTool,
};
