export default function Page() {
  return (
    <main className="h-dvh w-full overflow-hidden bg-[#060a10]">
      <iframe
        src="/riderouter_v11.html"
        title="RideRouter Bangkok cycling planner"
        className="h-full w-full border-0"
        allow="geolocation; screen-wake-lock"
      />
    </main>
  )
}
