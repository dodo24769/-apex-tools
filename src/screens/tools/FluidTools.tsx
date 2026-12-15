import { useState } from 'react';

import { ResultCard } from '@/components/tools/ResultCard';
import { WeightField } from '@/components/tools/WeightField';
import { NumberField } from '@/components/ui/NumberField';
import { Segmented } from '@/components/ui/Segmented';
import { usePatientWeight } from '@/state/PatientWeightContext';
import {
  calcCriBag,
  calcCriSyringe,
  calcDextrose,
  calcDripRate,
  calcFluidPlan,
  DOSE_RATE_UNITS,
  GIVING_SET_FACTORS,
  parseNumber as n,
  type DoseRateUnit,
  type GivingSetFactor,
} from '@/utils/calculators';

const DROP_FACTORS = GIVING_SET_FACTORS.map((g) => ({ id: g, label: g === 60 ? '60 (micro)' : String(g) }));
const RATE_UNITS = DOSE_RATE_UNITS.map((u) => ({ id: u, label: u }));
const REPLACE_HOURS = [
  { id: '24', label: '24 h' },
  { id: '48', label: '48 h' },
] as const;

export function FluidPlanTool() {
  const { weight } = usePatientWeight();
  const [maint, setMaint] = useState('');
  const [pct, setPct] = useState('');
  const [hours, setHours] = useState<'24' | '48'>('24');
  const [losses, setLosses] = useState('0');

  const result = calcFluidPlan({
    weight,
    maintenanceMlPerKgDay: n(maint),
    dehydrationPct: n(pct),
    replaceOverHours: Number(hours),
    ongoingLossesMlPerDay: n(losses),
  });

  return (
    <>
      <WeightField />
      <NumberField
        label="Maintenance rate"
        unit="mL/kg/day"
        value={maint}
        onChangeText={setMaint}
        hint="Enter the rate for this species; it is not assumed."
      />
      <NumberField label="Dehydration" unit="%" value={pct} onChangeText={setPct} hint="0 if not dehydrated." />
      <Segmented label="Replace the deficit over" options={REPLACE_HOURS} value={hours} onChange={setHours} />
      <NumberField label="Ongoing losses" unit="mL/day" value={losses} onChangeText={setLosses} />
      <ResultCard
        result={result}
        figures={(v) => [
          { label: `Rate for the first ${hours} h`, value: v.mlPerHour, unit: 'mL/hr', primary: true },
          { label: 'Then, maintenance and losses only', value: v.mlPerHourAfterDeficit, unit: 'mL/hr' },
          { label: 'Deficit', value: v.deficitMl, unit: 'mL' },
          { label: 'Maintenance', value: v.maintenanceMlPerDay, unit: 'mL/day' },
        ]}
      />
    </>
  );
}

export function DripRateTool() {
  const [rate, setRate] = useState('');
  const [factor, setFactor] = useState<GivingSetFactor | undefined>();

  const result = calcDripRate({ mlPerHour: n(rate), dropFactor: factor });

  return (
    <>
      <NumberField label="Infusion rate" unit="mL/hr" value={rate} onChangeText={setRate} />
      <Segmented label="Giving set" options={DROP_FACTORS} value={factor} onChange={setFactor} />
      <ResultCard
        result={result}
        figures={(v) => [
          { label: 'Drip rate', value: v.dropsPerMinute, unit: 'drops/min', primary: true },
          { label: 'One drop every', value: v.secondsPerDrop, unit: 's' },
        ]}
      />
    </>
  );
}

export function CriSyringeTool() {
  const { weight } = usePatientWeight();
  const [dose, setDose] = useState('');
  const [unit, setUnit] = useState<DoseRateUnit | undefined>();
  const [conc, setConc] = useState('');

  const result = calcCriSyringe({ weight, doseRate: n(dose), unit, concentrationMgPerMl: n(conc) });

  return (
    <>
      <WeightField />
      <NumberField label="Dose rate" unit={unit} value={dose} onChangeText={setDose} />
      <Segmented label="Dose rate unit" options={RATE_UNITS} value={unit} onChange={setUnit} />
      <NumberField label="Drug concentration in the syringe" unit="mg/mL" value={conc} onChangeText={setConc} />
      <ResultCard
        result={result}
        figures={(v) => [
          { label: 'Pump rate', value: v.mlPerHour, unit: 'mL/hr', primary: true },
          { label: 'Drug delivered', value: v.mgPerHour, unit: 'mg/hr' },
        ]}
      />
    </>
  );
}

export function CriBagTool() {
  const { weight } = usePatientWeight();
  const [dose, setDose] = useState('');
  const [unit, setUnit] = useState<DoseRateUnit | undefined>();
  const [fluidRate, setFluidRate] = useState('');
  const [bag, setBag] = useState('');
  const [stock, setStock] = useState('');

  const result = calcCriBag({
    weight,
    doseRate: n(dose),
    unit,
    fluidRateMlPerHour: n(fluidRate),
    bagVolumeMl: n(bag),
    stockConcentrationMgPerMl: n(stock),
  });

  return (
    <>
      <WeightField />
      <NumberField label="Dose rate" unit={unit} value={dose} onChangeText={setDose} />
      <Segmented label="Dose rate unit" options={RATE_UNITS} value={unit} onChange={setUnit} />
      <NumberField label="Fluid rate" unit="mL/hr" value={fluidRate} onChangeText={setFluidRate} />
      <NumberField label="Bag volume" unit="mL" value={bag} onChangeText={setBag} />
      <NumberField label="Stock drug concentration" unit="mg/mL" value={stock} onChangeText={setStock} />
      <ResultCard
        result={result}
        figures={(v) => [
          { label: 'Stock to add', value: v.stockMlToAdd, unit: 'mL', primary: true },
          { label: 'Drug to add', value: v.mgToAdd, unit: 'mg' },
          { label: 'Final concentration in the bag', value: v.finalConcentrationMgPerMl, unit: 'mg/mL' },
        ]}
      />
    </>
  );
}

export function DextroseTool() {
  const [bag, setBag] = useState('');
  const [target, setTarget] = useState('');
  const [stock, setStock] = useState('50');

  const result = calcDextrose({ bagVolumeMl: n(bag), targetPct: n(target), stockPct: n(stock) });

  return (
    <>
      <NumberField label="Bag volume" unit="mL" value={bag} onChangeText={setBag} />
      <NumberField label="Target dextrose" unit="%" value={target} onChangeText={setTarget} />
      <NumberField label="Dextrose stock" unit="%" value={stock} onChangeText={setStock} />
      <ResultCard
        result={result}
        figures={(v) => [
          { label: 'Withdraw this from the bag, then add the same volume of stock', value: v.replaceMl, unit: 'mL', primary: true },
          { label: 'Or add straight to the bag', value: v.addMl, unit: 'mL' },
          { label: 'Bag volume after adding', value: v.addFinalVolumeMl, unit: 'mL' },
        ]}
      />
    </>
  );
}
