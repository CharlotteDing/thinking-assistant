'use client'

import { useState, useEffect, useRef } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import {
  MessageSquare,
  Brain,
  Database,
  Search,
  Send,
  Sparkles,
  Link2,
  Tag,
  Clock,
  ChevronRight,
  FolderOpen,
  RefreshCw,
  Loader2,
  Lightbulb,
  ArrowRight,
  BookOpen,
  User,
  LogOut,
  Crown,
  Settings
} from 'lucide-react'

// ========== Types ==========
interface Message {
  id: string
  role: 'user' | 'assistant' | 'system'
  content: string
  messageType: string
  createdAt: string
}

interface FragmentWithProcessed {
  id: string
  content: string
  source: string
  createdAt: string
  processed?: {
    keywords: string
    topics: string
    sentiment: string
    summary: string
    isConclusion: boolean
    conclusionType: string | null
    hiddenPremise: string | null
    followUpQuestions: string | null
  }
  tags?: Array<{ tag: { name: string; category: string } }>
}

interface KnowledgeTopic {
  id: string
  name: string
  description: string | null
  layer: string
  _count: { fragments: number }
  fragments: Array<{
    processed: {
      fragment: { content: string; createdAt: string }
      summary: string
      keywords: string
    }
  }>
}

// ========== Main App ==========
export default function Home() {
  const [activeTab, setActiveTab] = useState('chat')
  const [user, setUser] = useState<{name: string; plan: 'free' | 'pro'} | null>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('thinking_user')
      if (saved) {
        try { return JSON.parse(saved) } catch {}
      }
    }
    return null
  })

  const handleLogin = (name: string) => {
    const u = { name, plan: 'free' as const }
    setUser(u)
    localStorage.setItem('thinking_user', JSON.stringify(u))
  }

  const handleLogout = () => {
    setUser(null)
    localStorage.removeItem('thinking_user')
  }

  // 未登录 → 显示登录页
  if (!user) {
    return <LoginPage onLogin={handleLogin} />
  }

  return (
    <div className="min-h-screen flex flex-col bg-background">
      {/* Header */}
      <header className="border-b bg-card/80 backdrop-blur-sm sticky top-0 z-50">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center">
            <Brain className="w-5 h-5 text-white" />
          </div>
          <h1 className="text-lg font-bold">显化思考助手</h1>
          <Badge variant="secondary" className="text-xs">Beta</Badge>
          {user.plan === 'pro' ? (
            <Badge className="text-xs bg-gradient-to-r from-amber-500 to-orange-500 text-white border-0">
              <Crown className="w-3 h-3 mr-0.5" />AI Pro
            </Badge>
          ) : (
            <Badge variant="outline" className="text-xs">免费版</Badge>
          )}
          <div className="ml-auto flex items-center gap-2">
            <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
              <div className="w-6 h-6 rounded-full bg-gradient-to-br from-violet-400 to-purple-500 flex items-center justify-center">
                <span className="text-white text-xs font-medium">{user.name[0]}</span>
              </div>
              <span className="hidden sm:inline">{user.name}</span>
            </div>
            <button onClick={handleLogout} className="text-muted-foreground hover:text-foreground p-1" title="退出登录">
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-6xl mx-auto w-full px-4 py-4">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="h-full">
          <TabsList className="grid w-full grid-cols-4 mb-4">
            <TabsTrigger value="chat" className="gap-1.5">
              <MessageSquare className="w-4 h-4" />
              <span className="hidden sm:inline">对话</span>
            </TabsTrigger>
            <TabsTrigger value="knowledge" className="gap-1.5">
              <Database className="w-4 h-4" />
              <span className="hidden sm:inline">知识库</span>
            </TabsTrigger>
            <TabsTrigger value="fragments" className="gap-1.5">
              <BookOpen className="w-4 h-4" />
              <span className="hidden sm:inline">碎片</span>
            </TabsTrigger>
            <TabsTrigger value="search" className="gap-1.5">
              <Search className="w-4 h-4" />
              <span className="hidden sm:inline">搜索</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="chat" className="mt-0">
            <ChatPanel />
          </TabsContent>
          <TabsContent value="knowledge" className="mt-0">
            <KnowledgePanel />
          </TabsContent>
          <TabsContent value="fragments" className="mt-0">
            <FragmentsPanel />
          </TabsContent>
          <TabsContent value="search" className="mt-0">
            <SearchPanel />
          </TabsContent>
        </Tabs>
      </main>
    </div>
  )
}

// ========== Chat Panel ==========
function ChatPanel() {
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [conversationId, setConversationId] = useState<string | null>(null)
  const [useAI, setUseAI] = useState(true) // true=Pro(AI), false=免费(规则引擎)
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [messages])

  const handleSend = async () => {
    if (!input.trim() || loading) return

    const userMsg: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: input.trim(),
      messageType: 'chat',
      createdAt: new Date().toISOString()
    }
    setMessages(prev => [...prev, userMsg])
    setInput('')
    setLoading(true)

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: input.trim(),
          conversationId,
          mode: useAI ? 'ai' : 'rule'
        })
      })

      const data = await res.json()

      if (data.success) {
        setConversationId(data.data.conversationId)

        const assistantMsg: Message = {
          id: (Date.now() + 1).toString(),
          role: 'assistant',
          content: data.data.assistantMessage.content,
          messageType: data.data.assistantMessage.messageType,
          createdAt: new Date().toISOString()
        }
        setMessages(prev => [...prev, assistantMsg])
      }
    } catch (error) {
      console.error('Chat error:', error)
    } finally {
      setLoading(false)
    }
  }

  const getMessageIcon = (msg: Message) => {
    switch (msg.messageType) {
      case 'conclusion_probe': return <Lightbulb className="w-4 h-4 text-amber-500" />
      case 'association_hint': return <Link2 className="w-4 h-4 text-blue-500" />
      case 'fragment_capture': return <Sparkles className="w-4 h-4 text-green-500" />
      default: return null
    }
  }

  const getMessageStyle = (msg: Message) => {
    switch (msg.messageType) {
      case 'conclusion_probe': return 'border-l-4 border-l-amber-400 bg-amber-50/50'
      case 'association_hint': return 'border-l-4 border-l-blue-400 bg-blue-50/50'
      case 'fragment_capture': return 'border-l-4 border-l-green-400 bg-green-50/50'
      default: return ''
    }
  }

  return (
    <div className="flex flex-col h-[calc(100vh-160px)]">
      {/* Chat Messages */}
      <ScrollArea className="flex-1 pr-4" ref={scrollRef}>
        {messages.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full text-muted-foreground gap-4 py-16">
            <Brain className="w-16 h-16 text-amber-500/40" />
            <div className="text-center space-y-2">
              <p className="text-lg font-medium">扔一段话给我</p>
              <p className="text-sm">碎片、想法、结论……我会帮你显化思考过程</p>
            </div>
            <div className="space-y-3 max-w-lg mt-4">
              {/* 碎片类 */}
              <div>
                <p className="text-xs text-muted-foreground mb-1.5">💭 随手扔个碎片</p>
                <div className="flex flex-wrap gap-2">
                  {[
                    '今天跑步的时候突然想通了一件事',
                    '这首歌让我想起去年夏天的感觉',
                    '凌晨三点醒来脑子里全是那个画面',
                  ].map(hint => (
                    <button
                      key={hint}
                      onClick={() => setInput(hint)}
                      className="text-xs px-3 py-1.5 rounded-full border hover:bg-accent transition-colors"
                    >
                      {hint}
                    </button>
                  ))}
                </div>
              </div>
              {/* 结论类 */}
              <div>
                <p className="text-xs text-muted-foreground mb-1.5">💡 说一个结论</p>
                <div className="flex flex-wrap gap-2">
                  {[
                    '我觉得这个项目应该先做MVP',
                    '读完那本书最大的收获是：行动比计划重要',
                    '我决定了，不再讨好所有人',
                  ].map(hint => (
                    <button
                      key={hint}
                      onClick={() => setInput(hint)}
                      className="text-xs px-3 py-1.5 rounded-full border border-amber-300 bg-amber-50 hover:bg-amber-100 transition-colors"
                    >
                      {hint}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Demo hint */}
        {messages.length === 0 && (
          <div className="flex justify-center pb-4">
            <button
              onClick={async () => {
                const res = await fetch('/api/demo/seed', { method: 'POST' })
                const data = await res.json()
                if (data.success) {
                  setMessages(data.data.messages)
                  setConversationId(data.data.conversationId)
                }
              }}
              className="text-xs text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1"
            >
              <Sparkles className="w-3 h-3" />
              加载演示对话，看看效果
            </button>
          </div>
        )}

        <div className="space-y-4 pb-4">
          {messages.map(msg => (
            <div
              key={msg.id}
              className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[80%] rounded-2xl px-4 py-3 ${
                  msg.role === 'user'
                    ? 'bg-primary text-primary-foreground'
                    : `bg-card border shadow-sm ${getMessageStyle(msg)}`
                }`}
              >
                {msg.role === 'assistant' && getMessageIcon(msg) && (
                  <div className="flex items-center gap-1.5 mb-1.5 text-xs text-muted-foreground">
                    {getMessageIcon(msg)}
                    <span>
                      {msg.messageType === 'conclusion_probe' && '结论追问'}
                      {msg.messageType === 'association_hint' && '关联唤醒'}
                      {msg.messageType === 'fragment_capture' && '碎片记录'}
                    </span>
                  </div>
                )}
                <div className="text-sm whitespace-pre-wrap">{msg.content}</div>
              </div>
            </div>
          ))}

          {loading && (
            <div className="flex justify-start">
              <div className="bg-card border shadow-sm rounded-2xl px-4 py-3">
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>正在思考...</span>
                </div>
              </div>
            </div>
          )}
        </div>
      </ScrollArea>

      {/* Input */}
      <div className="border-t pt-3 mt-3">
        <div className="flex gap-2 items-center">
          <button
            onClick={() => setUseAI(!useAI)}
            className={`text-xs px-2.5 py-1 rounded-full border transition-colors flex-shrink-0 ${
              useAI
                ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-white border-transparent'
                : 'bg-muted text-muted-foreground border-border'
            }`}
            title={useAI ? 'AI Pro模式（调用大模型深度分析）' : '免费模式（规则引擎处理，无需API）'}
          >
            {useAI ? '🤖 AI Pro' : '📋 免费'}
          </button>
          <Input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && handleSend()}
            placeholder="扔一段想法、碎片、或者结论..."
            disabled={loading}
            className="flex-1"
          />
          <Button onClick={handleSend} disabled={loading || !input.trim()} size="icon">
            <Send className="w-4 h-4" />
          </Button>
        </div>
      </div>
    </div>
  )
}

// ========== Knowledge Panel ==========
function KnowledgePanel() {
  const [topics, setTopics] = useState<KnowledgeTopic[]>([])
  const [stats, setStats] = useState<any>({})
  const [loading, setLoading] = useState(true)
  const [organizing, setOrganizing] = useState(false)

  const fetchKnowledge = async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/knowledge')
      const data = await res.json()
      if (data.success) {
        setTopics(data.data.topics || [])
        setStats(data.data.stats || {})
      }
    } catch (error) {
      console.error('Knowledge fetch error:', error)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchKnowledge()
  }, [])

  const handleOrganize = async () => {
    setOrganizing(true)
    try {
      const res = await fetch('/api/knowledge/auto-organize', { method: 'POST' })
      const data = await res.json()
      if (data.success) {
        await fetchKnowledge()
      }
    } catch (error) {
      console.error('Organize error:', error)
    } finally {
      setOrganizing(false)
    }
  }

  const getLayerBadge = (layer: string) => {
    if (layer === 'coarse') return <Badge variant="default" className="text-xs">粗粒度</Badge>
    return <Badge variant="outline" className="text-xs">细粒度</Badge>
  }

  return (
    <div className="space-y-4">
      {/* Stats Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Card>
          <CardContent className="p-4 text-center">
            <div className="text-2xl font-bold">{stats.totalFragments || 0}</div>
            <div className="text-xs text-muted-foreground">总碎片</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <div className="text-2xl font-bold">{stats.processedFragments || 0}</div>
            <div className="text-xs text-muted-foreground">已处理</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <div className="text-2xl font-bold">{stats.totalTopics || 0}</div>
            <div className="text-xs text-muted-foreground">知识主题</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <div className="text-2xl font-bold text-amber-600">{stats.unorganizedFragments || 0}</div>
            <div className="text-xs text-muted-foreground">待归类</div>
          </CardContent>
        </Card>
      </div>

      {/* Organize Button */}
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-medium text-muted-foreground">知识主题</h3>
        <Button
          variant="outline"
          size="sm"
          onClick={handleOrganize}
          disabled={organizing || (stats.unorganizedFragments || 0) < 2}
        >
          {organizing ? (
            <><Loader2 className="w-3 h-3 mr-1 animate-spin" />整理中...</>
          ) : (
            <><RefreshCw className="w-3 h-3 mr-1" />AI自动归类</>
          )}
        </Button>
      </div>

      {/* Topics List */}
      {loading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
        </div>
      ) : topics.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center text-muted-foreground">
            <FolderOpen className="w-12 h-12 mx-auto mb-3 opacity-40" />
            <p className="text-sm">还没有知识主题</p>
            <p className="text-xs mt-1">先去对话页扔几个碎片，然后点击「AI自动归类」</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {topics.map(topic => (
            <Card key={topic.id}>
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <CardTitle className="text-base">{topic.name}</CardTitle>
                    {getLayerBadge(topic.layer)}
                    <Badge variant="secondary" className="text-xs">
                      {topic._count.fragments} 条碎片
                    </Badge>
                  </div>
                </div>
                {topic.description && (
                  <p className="text-xs text-muted-foreground mt-1">{topic.description}</p>
                )}
              </CardHeader>
              <CardContent className="pt-0">
                <div className="space-y-2">
                  {topic.fragments.slice(0, 3).map((tf, i) => (
                    <div key={i} className="flex items-start gap-2 text-sm p-2 rounded-lg bg-muted/50">
                      <ChevronRight className="w-3 h-3 mt-1 text-muted-foreground flex-shrink-0" />
                      <div className="flex-1 min-w-0">
                        <p className="truncate">{tf.processed.fragment.content}</p>
                        <p className="text-xs text-muted-foreground mt-0.5">{tf.processed.summary}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}

// ========== Fragments Panel ==========
function FragmentsPanel() {
  const [fragments, setFragments] = useState<FragmentWithProcessed[]>([])
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [expandedId, setExpandedId] = useState<string | null>(null)

  const fetchFragments = async (p: number = 1) => {
    setLoading(true)
    try {
      const res = await fetch(`/api/fragments?page=${p}&limit=15`)
      const data = await res.json()
      if (data.success) {
        setFragments(data.data.fragments)
        setTotalPages(data.data.pagination.totalPages)
        setPage(p)
      }
    } catch (error) {
      console.error('Fragments fetch error:', error)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchFragments()
  }, [])

  const getSentimentBadge = (sentiment: string) => {
    const map: Record<string, { label: string; variant: 'default' | 'secondary' | 'outline' | 'destructive' }> = {
      positive: { label: '积极', variant: 'default' },
      negative: { label: '消极', variant: 'destructive' },
      neutral: { label: '中性', variant: 'secondary' },
      confused: { label: '困惑', variant: 'outline' }
    }
    const s = map[sentiment] || map.neutral
    return <Badge variant={s.variant} className="text-xs">{s.label}</Badge>
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-medium text-muted-foreground">
          全部碎片（按时间倒序）
        </h3>
        <Button variant="ghost" size="sm" onClick={() => fetchFragments(page)}>
          <RefreshCw className="w-3 h-3 mr-1" />刷新
        </Button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
        </div>
      ) : fragments.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center text-muted-foreground">
            <Sparkles className="w-12 h-12 mx-auto mb-3 opacity-40" />
            <p className="text-sm">还没有碎片</p>
            <p className="text-xs mt-1">去对话页扔一段话试试</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {fragments.map(f => (
            <Card
              key={f.id}
              className="cursor-pointer hover:shadow-sm transition-shadow"
              onClick={() => setExpandedId(expandedId === f.id ? null : f.id)}
            >
              <CardContent className="p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm">{f.content}</p>
                    <div className="flex items-center gap-2 mt-2 flex-wrap">
                      <span className="text-xs text-muted-foreground flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {new Date(f.createdAt).toLocaleString('zh-CN')}
                      </span>
                      <Badge variant="outline" className="text-xs">{f.source}</Badge>
                      {f.processed?.isConclusion && (
                        <Badge className="text-xs bg-amber-500">结论</Badge>
                      )}
                      {f.processed && getSentimentBadge(f.processed.sentiment)}
                    </div>
                  </div>
                  <ChevronRight className={`w-4 h-4 text-muted-foreground transition-transform flex-shrink-0 ${expandedId === f.id ? 'rotate-90' : ''}`} />
                </div>

                {/* Expanded Details */}
                {expandedId === f.id && f.processed && (
                  <div className="mt-3 pt-3 border-t space-y-2">
                    <div>
                      <span className="text-xs font-medium text-muted-foreground">AI摘要：</span>
                      <p className="text-sm mt-0.5">{f.processed.summary}</p>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <span className="text-xs text-muted-foreground">关键词：</span>
                      {f.processed.keywords.split(',').filter(Boolean).map(kw => (
                        <Badge key={kw} variant="secondary" className="text-xs">{kw}</Badge>
                      ))}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <span className="text-xs text-muted-foreground">主题：</span>
                      {f.processed.topics.split(',').filter(Boolean).map(t => (
                        <Badge key={t} variant="outline" className="text-xs">{t}</Badge>
                      ))}
                    </div>
                    {f.processed.hiddenPremise && (
                      <div>
                        <span className="text-xs font-medium text-amber-600">隐含前提：</span>
                        <p className="text-sm mt-0.5">{f.processed.hiddenPremise}</p>
                      </div>
                    )}
                    {f.processed.followUpQuestions && (
                      <div>
                        <span className="text-xs font-medium text-blue-600">追问问题：</span>
                        <ul className="mt-1 space-y-1">
                          {JSON.parse(f.processed.followUpQuestions).map((q: string, i: number) => (
                            <li key={i} className="text-sm flex items-start gap-1.5">
                              <ArrowRight className="w-3 h-3 mt-1 text-blue-400 flex-shrink-0" />
                              {q}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          ))}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-2 pt-4">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => fetchFragments(page - 1)}
              >
                上一页
              </Button>
              <span className="text-sm text-muted-foreground">{page} / {totalPages}</span>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => fetchFragments(page + 1)}
              >
                下一页
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

// ========== Login Page ==========
function LoginPage({ onLogin }: { onLogin: (name: string) => void }) {
  const [name, setName] = useState('')
  const [step, setStep] = useState<'name' | 'ready'>('name')

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-amber-50 via-orange-50 to-rose-50">
      <div className="w-full max-w-md px-6">
        {/* Logo & Title */}
        <div className="text-center mb-8">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center mx-auto mb-4 shadow-lg">
            <Brain className="w-9 h-9 text-white" />
          </div>
          <h1 className="text-2xl font-bold">显化思考助手</h1>
          <p className="text-sm text-muted-foreground mt-2">把碎片变成思考，把思考变成认知</p>
        </div>

        {step === 'name' ? (
          <Card className="shadow-lg border-0">
            <CardContent className="p-6">
              <h2 className="text-lg font-semibold mb-4 text-center">你叫什么名字？</h2>
              <div className="space-y-4">
                <Input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && name.trim() && setStep('ready')}
                  placeholder="输入你的昵称"
                  className="text-center text-lg h-12"
                  maxLength={20}
                  autoFocus
                />
                <Button
                  onClick={() => setStep('ready')}
                  disabled={!name.trim()}
                  className="w-full h-11 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600"
                >
                  开始
                </Button>
              </div>
            </CardContent>
          </Card>
        ) : (
          <Card className="shadow-lg border-0">
            <CardContent className="p-6">
              <div className="text-center mb-6">
                <div className="w-14 h-14 rounded-full bg-gradient-to-br from-violet-400 to-purple-500 flex items-center justify-center mx-auto mb-3">
                  <span className="text-white text-xl font-bold">{name[0]}</span>
                </div>
                <p className="text-lg font-medium">{name}</p>
                <p className="text-xs text-muted-foreground">准备好开始显化你的思考了吗？</p>
              </div>

              {/* Plan selection */}
              <div className="space-y-3 mb-6">
                <button
                  onClick={() => onLogin(name.trim())}
                  className="w-full p-4 rounded-xl border-2 border-border hover:border-amber-300 hover:bg-amber-50/50 transition-all text-left"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-muted flex items-center justify-center">
                      <Sparkles className="w-5 h-5 text-muted-foreground" />
                    </div>
                    <div className="flex-1">
                      <div className="font-medium text-sm">免费版</div>
                      <div className="text-xs text-muted-foreground">规则引擎处理，零成本，即时响应</div>
                    </div>
                    <Badge variant="secondary" className="text-xs">免费</Badge>
                  </div>
                </button>

                <button
                  onClick={() => onLogin(name.trim())}
                  className="w-full p-4 rounded-xl border-2 border-amber-300 bg-gradient-to-r from-amber-50 to-orange-50 hover:from-amber-100 hover:to-orange-100 transition-all text-left"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-amber-500 to-orange-500 flex items-center justify-center">
                      <Crown className="w-5 h-5 text-white" />
                    </div>
                    <div className="flex-1">
                      <div className="font-medium text-sm">AI Pro</div>
                      <div className="text-xs text-muted-foreground">AI深度分析，个性化追问，隐含前提挖掘</div>
                    </div>
                    <Badge className="text-xs bg-gradient-to-r from-amber-500 to-orange-500 text-white border-0">Pro</Badge>
                  </div>
                </button>
              </div>

              <Button
                onClick={() => onLogin(name.trim())}
                className="w-full h-11 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600"
              >
                进入 →
              </Button>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  )
}

// ========== Search Panel ==========
function SearchPanel() {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<any[]>([])
  const [searching, setSearching] = useState(false)
  const [searched, setSearched] = useState(false)

  const handleSearch = async () => {
    if (!query.trim()) return
    setSearching(true)
    setSearched(true)

    try {
      const res = await fetch(`/api/search?q=${encodeURIComponent(query.trim())}`)
      const data = await res.json()
      if (data.success) {
        setResults(data.data)
      }
    } catch (error) {
      console.error('Search error:', error)
    } finally {
      setSearching(false)
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
          placeholder="搜索碎片、关键词、主题..."
          className="flex-1"
        />
        <Button onClick={handleSearch} disabled={searching || !query.trim()}>
          {searching ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
        </Button>
      </div>

      {!searched ? (
        <Card>
          <CardContent className="p-8 text-center text-muted-foreground">
            <Search className="w-12 h-12 mx-auto mb-3 opacity-40" />
            <p className="text-sm">输入关键词搜索你的碎片和知识库</p>
          </CardContent>
        </Card>
      ) : results.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center text-muted-foreground">
            <p className="text-sm">没有找到相关内容</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          <p className="text-sm text-muted-foreground">找到 {results.length} 条结果</p>
          {results.map((r, i) => (
            <Card key={i}>
              <CardContent className="p-4">
                <p className="text-sm">{r.content}</p>
                <div className="flex items-center gap-2 mt-2 flex-wrap">
                  {r.processed?.keywords?.split(',').filter(Boolean).map((kw: string) => (
                    <Badge key={kw} variant="secondary" className="text-xs">{kw}</Badge>
                  ))}
                  {r.processed?.topics?.split(',').filter(Boolean).map((t: string) => (
                    <Badge key={t} variant="outline" className="text-xs">{t}</Badge>
                  ))}
                  <Badge variant="outline" className="text-xs">
                    匹配来源: {r.source === 'content' ? '内容' : r.source === 'keywords' ? '关键词' : '摘要'}
                  </Badge>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
