  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    animeApi
      .getHome(source)
      .then((data) => {
        if (!active) return;
        setOngoing(data.ongoing);
        setCompleted(data.completed);
        setHeroIndex(0);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(
          err instanceof Error
            ? err.message
            : `Sumber ${source} sedang gangguan. Coba ganti ke sumber lain di pojok kanan atas.`
        );
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [source]);
