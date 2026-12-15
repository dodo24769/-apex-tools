import { useState } from 'react';

import { ResultCard } from '@/components/tools/ResultCard';
import { WeightField } from '@/components/tools/WeightField';
import { NumberField } from '@/components/ui/NumberField';
import { usePatientWeight } from '@/state/PatientWeightContext';
import { calcBloodSample, calcTransfusion, parseNumber as n } from '@/utils/calculators';

export function TransfusionTool() {
  const { weight } = usePatientWeight();
  const [bv, setBv] = useState('');
  const [target, setTarget] = useState('');
  const [current, setCurrent] = useState('');
  const [donor, setDonor] = useState('');

  const result = calcTransfusion({
    weight,
    bloodVolumeMlPerKg: n(bv),
    targetPcv: n(target),
    currentPcv: n(current),
    donorPcv: n(donor),
  });

  return (
    <>
      <WeightField label="Recipient weight" />
      <NumberField
        label="Blood volume for this species"
        unit="mL/kg"
        value={bv}
        onChangeText={setBv}
        hint="Required. It varies widely between taxa, so no value is assumed."
      />
      <NumberField label="Target PCV" unit="%" value={target} onChangeText={setTarget} />
      <NumberField label="Current PCV" unit="%" value={current} onChangeText={setCurrent} />
      <NumberField label="Donor PCV" unit="%" value={donor} onChangeText={setDonor} />
      <ResultCard result={result} figures={(v) => [{ label: 'Whole blood to give', value: v, unit: 'mL', primary: true }]} />
    </>
  );
}

export function BloodSampleTool() {
  const { weight } = usePatientWeight();
  const [bvPct, setBvPct] = useState('');

  const result = calcBloodSample({ weight, bloodVolumePctBodyWeight: n(bvPct) });

  return (
    <>
      <WeightField />
      <NumberField
        label="Blood volume, optional"
        unit="% body weight"
        value={bvPct}
        onChangeText={setBvPct}
        hint="Only shows the total volume for context; it does not change the limit."
      />
      <ResultCard
        result={result}
        figures={(v) => [
          { label: 'Maximum draw', value: v.maxDrawMl, unit: 'mL', primary: true },
          ...(v.totalBloodVolumeMl !== undefined
            ? [{ label: 'Estimated total blood volume', value: v.totalBloodVolumeMl, unit: 'mL' }]
            : []),
        ]}
      />
    </>
  );
}
