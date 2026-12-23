import { Component, OnDestroy, OnInit } from "@angular/core";
import { ActivatedRoute, Router } from "@angular/router";
import { Subscription } from "rxjs";
import { fakeData } from "../../data/fakeData";
import { postType } from "../../components/post/post.types";

type Vote = -1 | 0 | 1;
type Sort = "Hot" | "New" | "Top";
type Community = { name: string; icon: string; color: string; members: string; description: string };
type DemoState = { votes: Record<string, Vote>; saved: string[]; joined: string[]; customPosts: postType[]; customCommunities: Community[]; comments: Record<string, { comment_author: string; comment_text: string; comment_score: number }[]>; commentVotes: Record<string, Vote>; dark: boolean };
const STORAGE_KEY = "reddit-community-demo-v2";
const communities: Community[] = [
  { name: "Nature", icon: "🌿", color: "#deeddf", members: "84.2k", description: "A little closer to the outdoors." },
  { name: "Space", icon: "✦", color: "#e2ddfd", members: "62.1k", description: "Explore the universe together." },
  { name: "Cooking", icon: "🍳", color: "#fee9c9", members: "45.8k", description: "Recipes and kitchen stories." },
  { name: "Gaming", icon: "🎮", color: "#e1eafa", members: "38.4k", description: "Play, discover and discuss." },
  { name: "Cats", icon: "🐈", color: "#fce2eb", members: "27.6k", description: "For the love of our feline friends." }
];

function freshState(): DemoState {
  return { votes: {}, saved: [], joined: [], customPosts: [], customCommunities: [], comments: {}, commentVotes: {}, dark: false };
}
function loadState(): DemoState {
  try { return { ...freshState(), ...JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}") }; } catch { return freshState(); }
}

@Component({
  selector: "app-main",
  templateUrl: "./main.component.html",
  styleUrls: ["./main.component.css"],
})
export class MainComponent implements OnInit, OnDestroy {
  readonly year = new Date().getFullYear();
  state = loadState();
  query = "";
  sort: Sort = "Hot";
  view = "Home";
  detailId = "";
  showMenu = false;
  sidebarOpen = false;
  modal: "post" | "community" | null = null;
  postTitle = "";
  postBody = "";
  postCommunity = "Nature";
  communityName = "";
  communityDescription = "";
  commentText = "";
  formError = "";
  notice = "";
  private noticeTimer: ReturnType<typeof setTimeout> | undefined;
  private subscription?: Subscription;
  sorts: Sort[] = ["Hot", "New", "Top"];

  constructor(private route: ActivatedRoute, private router: Router) {}

  ngOnInit() {
    this.subscription = this.route.paramMap.subscribe(params => {
      this.detailId = params.get("id") || "";
      this.commentText = "";
    });
  }
  ngOnDestroy() {
    this.subscription?.unsubscribe();
    if (this.noticeTimer) clearTimeout(this.noticeTimer);
  }
  get communities() { return [...communities, ...this.state.customCommunities]; }
  get allPosts() { return [...this.state.customPosts, ...fakeData.posts]; }
  get detail() { return this.allPosts.find(p => p.id === this.detailId); }
  get pageTitle() { return this.view === "Home" ? "Home" : this.view === "Popular" ? "Popular" : this.view === "Saved" ? "Saved posts" : "r/" + this.view; }
  get pageDescription() {
    if (this.view === "Home") return "Discover what's happening across your favorite communities.";
    if (this.view === "Popular") return "The conversations getting the most attention.";
    if (this.view === "Saved") return "Come back to the posts you want to keep.";
    return this.community(this.view).description;
  }
  get filteredPosts() {
    const query = this.query.trim().toLowerCase();
    let posts = this.allPosts.filter(post => (this.view === "Saved" ? this.isSaved(post.id) : ["Home", "Popular"].includes(this.view) || post.subreddit.name === this.view) &&
      (!query || [post.title, post.post_comment, post.author, post.subreddit.name, "r/" + post.subreddit.name].some(value => value.toLowerCase().includes(query))));
    if (this.sort === "Top" || this.view === "Popular") posts = posts.sort((a,b) => this.score(b) - this.score(a));
    else if (this.sort === "New") posts = [...posts.filter(p=>this.state.customPosts.includes(p)), ...posts.filter(p=>!this.state.customPosts.includes(p)).reverse()];
    return posts;
  }
  community(name: string): Community { return this.communities.find(c => c.name === name) || { name, icon: name.charAt(0).toUpperCase(), color: "#f5e3d2", members: "0", description: "A community created in this demo." }; }
  score(post: postType) { return post.score + (this.state.votes[post.id] || 0); }
  vote(post: postType, direction: Vote) {
    this.state.votes[post.id] = this.state.votes[post.id] === direction ? 0 : direction;
    this.persist();
  }
  isSaved(id: string) { return this.state.saved.includes(id); }
  save(post: postType) {
    const saved = this.isSaved(post.id);
    this.state.saved = saved ? this.state.saved.filter(id => id !== post.id) : [...this.state.saved, post.id];
    this.persist(); this.notify(saved ? "Post removed from saved." : "Post saved to your collection.");
  }
  isJoined(name: string) { return this.state.joined.includes(name); }
  join(name: string) {
    const joined = this.isJoined(name);
    this.state.joined = joined ? this.state.joined.filter(c => c !== name) : [...this.state.joined, name];
    this.persist(); this.notify(joined ? "Community left." : "You joined r/" + name + ".");
  }
  navigate(view: string) {
    this.view = view;
    this.query = "";
    this.sort = view === "Popular" ? "Top" : "Hot";
    this.sidebarOpen = false;
    this.showMenu = false;
    if (this.detailId) { this.router.navigate(["/"]); }
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  }
  onSearch() {
    if (this.detailId) { this.view = "Home"; this.router.navigate(["/"]); }
  }
  openPost(id: string) {
    this.router.navigate(["/post", id]);
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  }
  comments(post: postType) { return [...post.comments, ...(this.state.comments[post.id] || [])]; }
  addComment(post: postType) {
    const text = this.commentText.trim();
    if (!text) return;
    (this.state.comments[post.id] ||= []).push({ comment_author: "you", comment_text: text, comment_score: 1 });
    this.commentText = ""; this.persist(); this.notify("Comment added locally.");
  }
  commentVote(postId: string, index: number, direction: Vote) {
    const key = postId + "-" + index;
    this.state.commentVotes[key] = this.state.commentVotes[key] === direction ? 0 : direction;
    this.persist();
  }
  commentScore(postId: string, index: number, score: number) { return score + (this.state.commentVotes[postId + "-" + index] || 0); }
  async share(post: postType) {
    const link = location.origin + this.router.serializeUrl(this.router.createUrlTree(["/post", post.id]));
    try { await navigator.clipboard.writeText(link); this.notify("Post link copied."); }
    catch { this.notify("Copy this link: " + link); }
  }
  toggleTheme() { this.state.dark = !this.state.dark; this.persist(); }
  openModal(type: "post" | "community") {
    this.modal = type; this.showMenu = false; this.formError = "";
    if (type === "post") this.postCommunity = this.communities.some(c=>c.name === this.view) ? this.view : this.communities[0].name;
  }
  closeModal() { this.modal = null; this.formError = ""; }
  createPost() {
    const title = this.postTitle.trim(), body = this.postBody.trim();
    if (!title || !body) { this.formError = "Add a title and some text."; return; }
    const newPost: postType = { id: "local-" + Date.now(), title, post_comment: body, author: "you", subreddit: { name: this.postCommunity, image: "" }, score: 1, img: "", comments: [] };
    this.state.customPosts = [newPost, ...this.state.customPosts]; this.postTitle = ""; this.postBody = "";
    this.persist(); this.closeModal(); this.navigate("Home"); this.notify("Post created on this device.");
  }
  createCommunity() {
    const name = this.communityName.trim().replace(/^r\//i, "");
    if (!/^[A-Za-z0-9_]{3,20}$/.test(name)) { this.formError = "Use 3–20 letters, numbers or underscores."; return; }
    if (this.communities.some(c=>c.name.toLowerCase()===name.toLowerCase())) { this.formError = "That community already exists."; return; }
    this.state.customCommunities.push({ name, icon: name[0].toUpperCase(), color: "#f5e3d2", members: "1", description: this.communityDescription.trim() || "A new community on this device." });
    this.state.joined.push(name);
    this.communityName = ""; this.communityDescription = "";
    this.persist(); this.closeModal(); this.navigate(name); this.notify("Your local community is ready.");
  }
  notify(message: string) {
    this.notice = message;
    if (this.noticeTimer) clearTimeout(this.noticeTimer);
    this.noticeTimer = setTimeout(()=>this.notice="", 5000);
  }
  persist() { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state)); } catch { /* browsing still works without persistence */ } }
  hideImage(event: Event) { (event.target as HTMLImageElement).style.display = "none"; }
}
