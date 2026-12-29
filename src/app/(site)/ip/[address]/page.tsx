import type { Metadata } from "next";
import { IPView } from "@/components/ip-view";

type Props = { params: Promise<{ address: string }> };

async function readAddress(params: Props["params"]): Promise<string> {
  const { address } = await params;
  try {
    return decodeURIComponent(address);
  } catch {
    return address;
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return {
    title: `${await readAddress(params)} 조회`,
    // 검색 로봇이 주소마다 유료 조회를 일으키지 않게 한다
    robots: { index: false },
  };
}

export default async function AddressPage({ params }: Props) {
  const address = await readAddress(params);
  return <IPView key={address} address={address} />;
}
