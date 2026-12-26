import { InfiniteCanvas } from '#components/InfiniteCanvas';

function App() {
  return (
    <main className="fixed inset-0 overflow-hidden bg-background">
      <InfiniteCanvas />
      <h1 className="pointer-events-none absolute top-4 left-4 text-xl font-semibold select-none">
        DSA Canvas
      </h1>
    </main>
  );
}

export default App;
