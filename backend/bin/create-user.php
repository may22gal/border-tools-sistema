<?php
declare(strict_types=1);
require dirname(__DIR__).'/src/bootstrap.php';
if(PHP_SAPI!=='cli')exit(1);

[$script,$username,$name,$role,$branchList]=array_pad($argv,5,'');
$options=array_slice($argv,5);
if(array_diff($options,['--invite','--cash']) || !isset(BT\Policy::PAGES[$role]) || !$username || !$name)
    throw new RuntimeException('Usage: create-user.php username display-name role Granjero,Troncoso [--invite] [--cash]');
$invite=in_array('--invite',$options,true);
$cash=in_array('--cash',$options,true);
$branches=explode(',',$branchList);
if(array_diff($branches,['Granjero','Troncoso']))throw new RuntimeException('Invalid branches');
if(($role==='ventas_g' && $branches!==['Granjero']) || ($role==='ventas_t' && $branches!==['Troncoso']))
    throw new RuntimeException('Sales role branch mismatch');
if($cash && !in_array($role,['ventas_g','ventas_t'],true))throw new RuntimeException('--cash requires a branch sales role');
if($invite && !BT\Auth::validUsername($username))throw new RuntimeException('Invalid invitation username');

$path=getenv('BT_CONFIG_FILE');
if(!$path || !is_file($path))throw new RuntimeException('Set BT_CONFIG_FILE');
$config=require $path;
$id=BT\uuid();
if($invite){
    $origin=$config['origin'];
    if(!preg_match('~^https://[a-z0-9.-]+(?::[0-9]+)?$~iD',$origin))throw new RuntimeException('An HTTPS origin is required');
    $token=bin2hex(random_bytes(32));
    $hash='invite:'.(time()+172800).':'.hash('sha256',$token);
}else{
    // Existing provisioning workflow reads the password from STDIN.
    $hash=BT\Auth::passwordHash(rtrim(stream_get_contents(STDIN),"\r\n"));
}

$db=BT\DB::connect($config);
$db->beginTransaction();
try{
    $q=$db->prepare('INSERT INTO users(id,username,display_name,password_hash,role) VALUES (?,?,?,?,?)');
    $q->execute([$id,$username,$name,$hash,$role]);
    $q=$db->prepare('INSERT INTO user_branches VALUES (?,?)');
    foreach(array_unique($branches) as $branch)$q->execute([$id,$branch]);
    if($cash){
        $q=$db->prepare("INSERT INTO user_permissions(user_id,permission,allowed) VALUES (?,?,1)");
        $q->execute([$id,'caja']);
        if($role==='ventas_t')$q->execute([$id,'credito']);
    }
    $db->commit();
}catch(Throwable $e){$db->rollBack();throw $e;}

if($invite)echo "$origin/#activar=$id.$token\n";
else echo "User provisioned. No password is printed.\n";
