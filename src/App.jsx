import { useEffect, useState } from 'react';
import DesignerRequestGuideScreen from './components/DesignerRequestGuideScreen.jsx';
import ProposalHistoryModal from './components/ProposalHistoryModal.jsx';
import { requestHospitals } from './api/hospitalApi.js';
import { saveStoredProposalHistory } from './utils/proposalHistoryStore.js';

export default function App() {
  const [draft, setDraft] = useState({});
  const [results, setResults] = useState([]);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [revision, setRevision] = useState(0);
  const search = draft.hospitalName?.trim() || '';
  const selected = results.find(item => item.hospitalName === search && item.id === draft.hospitalId);

  useEffect(() => {
    let active = true;
    if (search.length < 2) setResults([]);
    else requestHospitals({ search }).then(items => {
      if (active) setResults(items);
    });
    return () => { active = false; };
  }, [search]);

  function restore(entry) {
    setDraft({ ...entry.formData, hospitalId: entry.hospitalLookup?.selectedId });
    setRevision(value => value + 1);
    setHistoryOpen(false);
  }

  return (
    <main className="app-shell builder-onboarding">
      <div className="input-sidebar input-sidebar-onboarding">
        <DesignerRequestGuideScreen
          key={revision}
          sharedFormData={draft}
          onSharedFormChange={setDraft}
          hospitalLookup={{ results, selectedId: selected?.id, selectedName: selected?.hospitalName }}
          onHospitalSelect={({ id, hospitalName }) => setDraft(current => ({
            ...current, hospitalName, hospitalId: id
          }))}
          onOpenHistory={() => setHistoryOpen(true)}
          onSave={() => saveStoredProposalHistory({
            builderStep: 'designer-guide',
            formData: draft,
            hospitalLookup: { selectedId: selected?.id, selectedName: selected?.hospitalName }
          })}
        />
      </div>
      <ProposalHistoryModal isOpen={historyOpen} onClose={() => setHistoryOpen(false)} onRestore={restore} />
    </main>
  );
}
