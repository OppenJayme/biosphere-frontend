export function useRouter() {
  return {
    refresh: () => {
      window.storageTransferTest.refreshes += 1;
    },
  };
}
