export function LoadingDots() {
  return (
    <div className="flex items-center justify-center gap-2">
      {[0, 1, 2].map((index) => (
        <span
          key={index}
          className="h-3 w-3 animate-pulse rounded-full bg-teal-300 shadow-[0_0_18px_rgba(45,212,191,0.8)]"
          style={{ animationDelay: `${index * 150}ms` }}
        />
      ))}
    </div>
  );
}

