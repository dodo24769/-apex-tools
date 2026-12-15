import { useState } from 'react';

import { ResultCard } from '@/components/tools/ResultCard';
import { WeightField } from '@/components/tools/WeightField';
import { NumberField } from '@/components/ui/NumberField';
import { usePatientWeight } from '@/state/PatientWeightContext';
import { calcDilution, calcDoseVolume, parseNumber as n } from '@/utils/calculators';

export function DoseVolumeTool() {
  const { weight } = usePatientWeight();
  const [dose, setDose] = useState('');
  const [conc, setConc] = useState('');

  const result = calcDoseVolume({ weight, doseMgPerKg: n(dose), concentrationMgPerMl: n(conc) });

  return (
    <>
      <WeightField />
      <NumberField label="Dose rate" unit="mg/kg" value={dose} onChangeText={setDose} />
      <NumberField label="Drug concentration" unit="mg/mL" value={conc} onChangeText={setConc} />
      <ResultCard
        result={result}
        figures={(v) => [
          { label: 'Volume to draw up', value: v.volumeMl, unit: 'mL', primary: true },
          { label: 'Total dose', value: v.totalMg, unit: 'mg' },
        ]}
      />
    </>
  );
}

export function DilutionTool() {
  const [c1, setC1] = useState('');
  const [c2, setC2] = useState('');
  const [v2, setV2] = useState('');

  const result = calcDilution({ stockConcentration: n(c1), targetConcentration: n(c2), finalVolumeMl: n(v2) });

  return (
    <>
      <NumberField label="Stock concentration" unit="mg/mL" value={c1} onChangeText={setC1} />
      <NumberField label="Target concentration" unit="mg/mL" value={c2} onChangeText={setC2} />
      <NumberField label="Final volume" unit="mL" value={v2} onChangeText={setV2} />
      <ResultCard
        result={result}
        figures={(v) => [
          { label: 'Stock', value: v.stockMl, unit: 'mL', primary: true },
          { label: 'Diluent', value: v.diluentMl, unit: 'mL', primary: true },
        ]}
      />
    </>
  );
}
