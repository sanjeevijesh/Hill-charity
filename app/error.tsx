'use client';
export default function ErrorPage({reset}:{reset:()=>void}){return <main className="not-found"><span>HILL CHARITY</span><h1>We’ll be back shortly.</h1><p>Please try again in a moment.</p><button className="button" onClick={reset}>Try again</button></main>;}
