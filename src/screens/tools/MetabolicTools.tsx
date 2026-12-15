import { useState } from 'react';

import { ResultCard } from '@/components/tools/ResultCard';
import { WeightField } from '@/components/tools/WeightField';
import { NumberField } from '@/components/ui/NumberField';
import { OptionList } from '@/components/ui/OptionList';
import { Segmented } from '@/components/ui/Segmented';
import { usePatientWeight } from '@/state/PatientWeightContext';
import type { WeightUnit } from '@/types';
import {
  calcDoseScaling,
  calcEnergy,
  convertMass,
  convertPressure,
  convertTemperature,
  convertVolume,
  METABOLIC_GROUPS,
  parseNumber as n,
  type MassUnit,
  type MetabolicGroup,
  type PressureUnit,
  type TemperatureUnit,
  type VolumeUnit,
} from '@/utils/calculators';

const GROUP_OPTIONS = METABOLIC_GROUPS.map((g) => ({ id: g.id, label: `${g.label} (K ${g.k})` }));
const WEIGHT_UNITS = [
  { id: 'g', label: 'g' },
  { id: 'kg', label: 'kg' },
] as const satisfies readonly { id: WeightUnit; label: string }[];

export function EnergyTool() {
  const { weight } = usePatientWeight();
  const [group, setGroup] = useState<MetabolicGroup | undefined>();

  const result = calcEnergy({ weight, group });

  return (
    <>
      <WeightField />
      <OptionList label="Animal group" options={GROUP_OPTIONS} value={group} onChange={setGroup} />
      <ResultCard
        result={result}
        figures={(v) => [
          { label: 'Minimum energy cost', value: v.mecKcalPerDay, unit: 'kcal/day', primary: true },
          { label: 'Specific metabolic rate', value: v.smrKcalPerKgDay, unit: 'kcal/kg/day' },
        ]}
      />
    </>
  );
}

export function DoseScalingTool() {
  const { weight } = usePatientWeight();
  const [refWeight, setRefWeight] = useState('');
  const [refUnit, setRefUnit] = useState<WeightUnit>('kg');
  const [refGroup, setRefGroup] = useState<MetabolicGroup | undefined>();
  const [refDose, setRefDose] = useState('');
  const [tgtGroup, setTgtGroup] = useState<MetabolicGroup | undefined>();

  const rw = n(refWeight);
  const result = calcDoseScaling({
    referenceWeight: rw === undefined ? undefined : { value: rw, unit: refUnit },
    referenceGroup: refGroup,
    referenceDoseMgPerKg: n(refDose),
    targetWeight: weight,
    targetGroup: tgtGroup,
  });

  return (
    <>
      <NumberField label="Reference species weight" unit={refUnit} value={refWeight} onChangeText={setRefWeight} />
      <Segmented options={WEIGHT_UNITS} value={refUnit} onChange={setRefUnit} />
      <OptionList label="Reference species group" options={GROUP_OPTIONS} value={refGroup} onChange={setRefGroup} />
      <NumberField label="Reference dose" unit="mg/kg" value={refDose} onChangeText={setRefDose} />
      <WeightField />
      <OptionList label="Patient's animal group" options={GROUP_OPTIONS} value={tgtGroup} onChange={setTgtGroup} />
      <ResultCard
        result={result}
        figures={(v) => [
          { label: 'EITHER: this dose per kg, at the reference interval', value: v.scaledDoseMgPerKg, unit: 'mg/kg', primary: true },
          { label: 'OR: the reference mg/kg, given this many times as often', value: v.frequencyMultiplier, unit: '×' },
        ]}
      />
    </>
  );
}

const MASS_UNITS = (['g', 'kg', 'lb', 'oz'] as const).map((u) => ({ id: u, label: u }));
const VOLUME_UNITS = (['mL', 'L'] as const).map((u) => ({ id: u, label: u }));
const PRESSURE_UNITS = (['mmHg', 'kPa', 'cmH2O'] as const).map((u) => ({ id: u, label: u }));
const TEMP_UNITS = [
  { id: 'C', label: '°C' },
  { id: 'F', label: '°F' },
] as const;
const KINDS = [
  { id: 'mass', label: 'Weight' },
  { id: 'volume', label: 'Volume' },
  { id: 'pressure', label: 'Pressure' },
  { id: 'temperature', label: 'Temperature' },
] as const;

export function UnitsTool() {
  const [kind, setKind] = useState<(typeof KINDS)[number]['id']>('mass');
  const [text, setText] = useState('');

  const [massFrom, setMassFrom] = useState<MassUnit>('lb');
  const [massTo, setMassTo] = useState<MassUnit>('kg');
  const [volFrom, setVolFrom] = useState<VolumeUnit>('L');
  const [volTo, setVolTo] = useState<VolumeUnit>('mL');
  const [pFrom, setPFrom] = useState<PressureUnit>('mmHg');
  const [pTo, setPTo] = useState<PressureUnit>('kPa');
  const [tFrom, setTFrom] = useState<TemperatureUnit>('F');
  const [tTo, setTTo] = useState<TemperatureUnit>('C');

  const v = n(text);
  const view = {
    mass: { from: massFrom, to: massTo, setFrom: setMassFrom, setTo: setMassTo, opts: MASS_UNITS, result: convertMass(v, massFrom, massTo) },
    volume: { from: volFrom, to: volTo, setFrom: setVolFrom, setTo: setVolTo, opts: VOLUME_UNITS, result: convertVolume(v, volFrom, volTo) },
    pressure: { from: pFrom, to: pTo, setFrom: setPFrom, setTo: setPTo, opts: PRESSURE_UNITS, result: convertPressure(v, pFrom, pTo) },
    temperature: { from: tFrom, to: tTo, setFrom: setTFrom, setTo: setTTo, opts: TEMP_UNITS, result: convertTemperature(v, tFrom, tTo) },
  }[kind] as {
    from: string;
    to: string;
    setFrom: (u: string) => void;
    setTo: (u: string) => void;
    opts: readonly { id: string; label: string }[];
    result: ReturnType<typeof convertMass>;
  };

  return (
    <>
      <Segmented label="Convert" options={KINDS} value={kind} onChange={setKind} />
      <NumberField label="Value" unit={view.opts.find((o) => o.id === view.from)?.label} value={text} onChangeText={setText} />
      <Segmented label="From" options={view.opts} value={view.from} onChange={view.setFrom} />
      <Segmented label="To" options={view.opts} value={view.to} onChange={view.setTo} />
      <ResultCard result={view.result} figures={(out) => [{ label: 'Result', value: out, unit: view.result.ok ? view.result.unit : '', primary: true }]} />
    </>
  );
}
