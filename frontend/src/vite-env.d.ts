/// <reference types="vite/client" />

interface PrepStubDev {
  setForceError: (value: boolean) => void
  setSearchFailure: (value: boolean) => void
}

interface Window {
  __prepStub?: PrepStubDev
}

