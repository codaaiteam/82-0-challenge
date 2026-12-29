import TeamGenerator from '../../82-0-team-generator/page'
import { pageMetadata, staticLangParams } from '@/lib/pageMeta'

export default function Page({ params }) {
  return <TeamGenerator params={params} />
}

export async function generateMetadata({ params }) {
  return pageMetadata(params?.lang, 'teamGenerator', '/82-0-team-generator')
}

export function generateStaticParams() {
  return staticLangParams()
}
